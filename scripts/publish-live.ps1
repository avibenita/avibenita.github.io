# Publish the current task to statistico.live through the existing GitHub Pages path.
# Run from any directory:
#   powershell -NoProfile -ExecutionPolicy Bypass -File scripts/publish-live.ps1 `
#     -Message "Why this change exists." `
#     -Paths relative/file.js,relative/other.js `
#     -ValidateCommand "exit 0"
# The script commits only -Paths, pushes HEAD to origin/main, waits for
# .github/workflows/static.yml, and compares the live bytes with the committed blob.

param(
    [string]$Message,
    [string[]]$Paths,
    [string]$ValidateCommand,
    [string]$ValidateFile,
    [string]$LiveBase = 'https://statistico.live',
    [int]$DeployTimeoutSeconds = 360,
    [int]$LiveTimeoutSeconds = 780
)

$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'

$script:ReportPrinted = $false
$script:Report = [ordered]@{
    Implementation = 'Not published'
    Validation     = 'Not run'
    Commit         = 'None'
    Push           = 'Not pushed'
    Deploy         = 'Not checked'
    Live           = 'Not checked'
    Issues         = 'None'
}

function Write-PublishReport {
    if ($script:ReportPrinted) { return }
    $script:ReportPrinted = $true
    Write-Host ''
    Write-Host "Implementation status: $($script:Report.Implementation)"
    Write-Host "Validation status: $($script:Report.Validation)"
    Write-Host "Git commit ID: $($script:Report.Commit)"
    Write-Host "Push status: $($script:Report.Push)"
    Write-Host "Live deployment status: $($script:Report.Deploy)"
    Write-Host "Verified live URL: $($script:Report.Live)"
    Write-Host "Remaining issues: $($script:Report.Issues)"
}

function Stop-Publish {
    param([int]$Code, [string]$Issue)
    if ($Issue) { $script:Report.Issues = $Issue }
    Write-Host "[publish-live] FAIL: $($script:Report.Issues)"
    Write-PublishReport
    exit $Code
}

function Invoke-Git {
    param([string[]]$GitArgs)
    # Git writes normal progress to stderr. Stop would turn that into a terminating error
    # and skip the certificate-store retry.
    $preference = $ErrorActionPreference
    $ErrorActionPreference = 'Continue'
    try {
        $output = & git -C $script:Root @GitArgs 2>&1
        $code = $LASTEXITCODE
    } finally {
        $ErrorActionPreference = $preference
    }
    $text = if ($output) { (($output | ForEach-Object { "$_" }) -join "`n").Trim() } else { '' }
    return @{ Code = $code; Text = $text }
}

function Invoke-GitOrSslRetry {
    param([string[]]$GitArgs)
    $result = Invoke-Git $GitArgs
    if ($result.Code -ne 0 -and $result.Text -match 'unable to get local issuer certificate') {
        Write-Host "[publish-live] retrying git with the Windows certificate store"
        $result = Invoke-Git (@('-c', 'http.sslBackend=schannel') + $GitArgs)
    }
    return $result
}

function Convert-ToRepoPath {
    param([string]$InputPath)
    if ([string]::IsNullOrWhiteSpace($InputPath)) {
        Stop-Publish 3 'A path in -Paths is empty.'
    }
    $child = $InputPath -replace '/', '\'
    $full = if ([System.IO.Path]::IsPathRooted($child)) {
        [System.IO.Path]::GetFullPath($child)
    } else {
        [System.IO.Path]::GetFullPath((Join-Path $script:Root $child))
    }
    $rootFull = [System.IO.Path]::GetFullPath($script:Root)
    $prefix = $rootFull.TrimEnd('\') + '\'
    if (-not $full.StartsWith($prefix, [System.StringComparison]::OrdinalIgnoreCase)) {
        Stop-Publish 3 "Path is outside the repository: $InputPath"
    }
    $relative = $full.Substring($prefix.Length) -replace '\\', '/'
    if ($relative -match '(^|/)\.env$|(^|/)credentials\.json$|\.pem$|(^|/)id_rsa$') {
        Stop-Publish 3 "Refusing to publish a secret-like file: $relative"
    }
    if (-not (Test-Path -LiteralPath $full)) {
        Stop-Publish 3 "Path does not exist: $relative"
    }
    if (-not (Test-Path -LiteralPath $full -PathType Leaf)) {
        Stop-Publish 3 "Path is not a file. Refusing to add a directory: $relative"
    }
    return $relative
}

function Get-OtherStatus {
    param([string[]]$Ours)
    $owned = @{}
    foreach ($path in $Ours) { $owned[$path] = $true }
    $parts = @(
        (Invoke-Git @('diff', '--name-only')),
        (Invoke-Git @('diff', '--cached', '--name-only')),
        (Invoke-Git @('ls-files', '--others', '--exclude-standard'))
    )
    $names = @()
    foreach ($result in $parts) {
        if ($result.Code -ne 0) { Stop-Publish 1 "Could not list working tree changes: $($result.Text)" }
        foreach ($line in ($result.Text -split "`r?`n")) {
            if ([string]::IsNullOrWhiteSpace($line)) { continue }
            $path = ($line.Trim() -replace '\\', '/')
            if (-not $owned.ContainsKey($path)) { $names += $path }
        }
    }
    return (($names | Sort-Object -Unique) -join "`n")
}

function Get-BlobBytes {
    param([string]$RelativePath)
    $temp = Join-Path $env:TEMP ("statistico-blob-" + [guid]::NewGuid().ToString('n'))
    $quotedRoot = $script:Root.Replace('"', '')
    $quotedTemp = $temp.Replace('"', '')
    $spec = "HEAD:$RelativePath"
    $preference = $ErrorActionPreference
    $ErrorActionPreference = 'Continue'
    try {
        cmd.exe /d /c "git -C `"$quotedRoot`" cat-file blob `"$spec`" > `"$quotedTemp`"" | Out-Null
        $blobCode = $LASTEXITCODE
    } finally {
        $ErrorActionPreference = $preference
    }
    if ($blobCode -ne 0 -or -not (Test-Path -LiteralPath $temp)) {
        Stop-Publish 6 "Could not read the committed blob for $RelativePath"
    }
    $bytes = [System.IO.File]::ReadAllBytes($temp)
    Remove-Item -LiteralPath $temp -Force
    return $bytes
}

function Get-LiveBody {
    param([string]$Url)
    $request = [System.Net.HttpWebRequest]::Create($Url)
    $request.Method = 'GET'
    $request.UserAgent = 'statistico-publish-live'
    $request.AutomaticDecompression = [System.Net.DecompressionMethods]::GZip -bor [System.Net.DecompressionMethods]::Deflate
    $request.CachePolicy = New-Object System.Net.Cache.RequestCachePolicy ([System.Net.Cache.RequestCacheLevel]::BypassCache)
    $request.Timeout = 60000
    $request.Headers.Add('Cache-Control', 'no-cache')
    $request.Headers.Add('Pragma', 'no-cache')
    $response = $null
    try {
        $response = $request.GetResponse()
    } catch [System.Net.WebException] {
        $response = $_.Exception.Response
        if (-not $response) { throw }
    }
    try {
        $stream = $response.GetResponseStream()
        $memory = New-Object System.IO.MemoryStream
        $stream.CopyTo($memory)
        $stream.Close()
        return @{
            Status       = [int]$response.StatusCode
            Bytes        = $memory.ToArray()
            LastModified = [string]$response.Headers['Last-Modified']
            Cache        = [string]$response.Headers['X-Cache']
        }
    } finally {
        $response.Close()
    }
}

function Test-SameBytes {
    param([byte[]]$Left, [byte[]]$Right)
    if ($Left.Length -ne $Right.Length) { return $false }
    for ($i = 0; $i -lt $Left.Length; $i++) {
        if ($Left[$i] -ne $Right[$i]) { return $false }
    }
    return $true
}

function Convert-ToLfBytes {
    param([byte[]]$Bytes)
    $text = [System.Text.Encoding]::UTF8.GetString($Bytes)
    $text = $text -replace "`r`n", "`n" -replace "`r", "`n"
    return [System.Text.Encoding]::UTF8.GetBytes($text)
}

function Test-LiveMatches {
    param([byte[]]$LiveBytes, [byte[]]$Blob)
    if (Test-SameBytes $LiveBytes $Blob) { return $true }
    if ($Blob.Length -gt 2000000) { return $false }
    return Test-SameBytes (Convert-ToLfBytes $LiveBytes) (Convert-ToLfBytes $Blob)
}

try {
    if ([string]::IsNullOrWhiteSpace($Message)) {
        Stop-Publish 3 'Commit message is required.'
    }
    $expandedPaths = @()
    foreach ($path in @($Paths)) {
        foreach ($part in ($path -split ',')) {
            if (-not [string]::IsNullOrWhiteSpace($part)) { $expandedPaths += $part.Trim() }
        }
    }
    $Paths = $expandedPaths
    if (-not $Paths -or $Paths.Count -eq 0) {
        Stop-Publish 3 'At least one file path is required. Refusing to stage the whole tree.'
    }
    if ([string]::IsNullOrWhiteSpace($ValidateCommand) -and [string]::IsNullOrWhiteSpace($ValidateFile)) {
        Stop-Publish 2 'A validation command or validation file is required. Refusing to publish without it.'
    }
    if ($ValidateFile) {
        if (-not (Test-Path -LiteralPath $ValidateFile)) {
            Stop-Publish 2 "Validation file does not exist: $ValidateFile"
        }
        $ValidateCommand = Get-Content -LiteralPath $ValidateFile -Raw
    }

    $script:Root = Split-Path -Parent $PSScriptRoot
    $top = Invoke-Git @('rev-parse', '--show-toplevel')
    if ($top.Code -ne 0) {
        Stop-Publish 1 "This script is not inside a git repository: $($top.Text)"
    }
    $topFull = [System.IO.Path]::GetFullPath($top.Text.Trim())
    $rootFull = [System.IO.Path]::GetFullPath($script:Root)
    if ($topFull -ne $rootFull) {
        Stop-Publish 1 "Repository root is $topFull, not the script checkout $rootFull."
    }

    $origin = Invoke-Git @('remote', 'get-url', 'origin')
    if ($origin.Code -ne 0 -or $origin.Text -notmatch 'github\.com[:/]avibenita/avibenita\.github\.io(\.git)?\s*$') {
        Stop-Publish 1 "origin is not avibenita/avibenita.github.io. Refusing to publish from '$($origin.Text)'."
    }
    $workflow = Join-Path $script:Root '.github\workflows\static.yml'
    if (-not (Test-Path -LiteralPath $workflow)) {
        Stop-Publish 1 'Missing .github/workflows/static.yml. Refusing to use a different deployment mechanism.'
    }

    $gitDirResult = Invoke-Git @('rev-parse', '--git-dir')
    if ($gitDirResult.Code -ne 0) { Stop-Publish 1 "git rev-parse --git-dir failed: $($gitDirResult.Text)" }
    $gitDir = $gitDirResult.Text.Trim()
    if (-not [System.IO.Path]::IsPathRooted($gitDir)) { $gitDir = Join-Path $script:Root $gitDir }
    if (Test-Path -LiteralPath (Join-Path $gitDir 'index.lock')) {
        Stop-Publish 1 'This checkout is locked (index.lock). Another process is using it.'
    }

    Write-Host "[publish-live] fetching origin/main"
    $fetch = Invoke-GitOrSslRetry @('fetch', 'origin', 'main')
    if ($fetch.Code -ne 0) {
        Stop-Publish 1 "git fetch origin main failed: $($fetch.Text)"
    }
    $head = (Invoke-Git @('rev-parse', 'HEAD')).Text.Trim()
    $remoteMain = (Invoke-Git @('rev-parse', 'origin/main')).Text.Trim()
    if ($head -ne $remoteMain) {
        Stop-Publish 1 "Checkout HEAD $head is not origin/main $remoteMain. Refusing to overwrite newer or diverged work."
    }
    $branch = (Invoke-Git @('rev-parse', '--abbrev-ref', 'HEAD')).Text.Trim()
    Write-Host "[publish-live] repository ok ($branch at $head)"

    $relativePaths = @()
    foreach ($path in $Paths) { $relativePaths += (Convert-ToRepoPath $path) }
    $relativePaths = @($relativePaths | Select-Object -Unique)
    $beforeOthers = Get-OtherStatus $relativePaths

    Write-Host "[publish-live] running validation"
    $validationFile = Join-Path $env:TEMP ("statistico-validate-" + [guid]::NewGuid().ToString('n') + '.ps1')
    [System.IO.File]::WriteAllText($validationFile, $ValidateCommand.Trim() + "`r`n")
    $validation = Start-Process -FilePath 'powershell.exe' -ArgumentList @(
        '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', $validationFile
    ) -WorkingDirectory $script:Root -Wait -PassThru -NoNewWindow
    Remove-Item -LiteralPath $validationFile -Force -ErrorAction SilentlyContinue
    if ($validation.ExitCode -ne 0) {
        $script:Report.Validation = "Failed (exit $($validation.ExitCode))"
        Stop-Publish 2 "Validation command failed with exit $($validation.ExitCode). Nothing was staged or committed."
    }
    $script:Report.Validation = 'Passed'
    $headAfterValidation = (Invoke-Git @('rev-parse', 'HEAD')).Text.Trim()
    if ($headAfterValidation -ne $head) {
        Stop-Publish 2 'Validation command changed HEAD. Nothing further was published.'
    }

    Write-Host "[publish-live] staging $($relativePaths.Count) path(s)"
    $add = Invoke-Git (@('add', '--') + $relativePaths)
    if ($add.Code -ne 0) {
        Invoke-Git (@('reset', '-q', '--') + $relativePaths) | Out-Null
        Stop-Publish 3 "git add failed: $($add.Text)"
    }
    $stagedResult = Invoke-Git @('diff', '--cached', '--name-only')
    $staged = @()
    foreach ($line in ($stagedResult.Text -split "`r?`n")) {
        if (-not [string]::IsNullOrWhiteSpace($line)) { $staged += ($line.Trim() -replace '\\', '/') }
    }
    $missing = @($relativePaths | Where-Object { $staged -notcontains $_ })
    $extra = @($staged | Where-Object { $relativePaths -notcontains $_ })
    if ($missing.Count -gt 0 -or $extra.Count -gt 0) {
        Invoke-Git (@('reset', '-q', '--') + $relativePaths) | Out-Null
        $detail = "Selective stage failed. Missing: $($missing -join ', '). Extra: $($extra -join ', '). Index was unstaged. Unrelated files were not changed."
        Stop-Publish 3 $detail
    }
    $afterStageOthers = Get-OtherStatus $relativePaths
    if ($afterStageOthers -ne $beforeOthers) {
        Invoke-Git (@('reset', '-q', '--') + $relativePaths) | Out-Null
        Stop-Publish 3 'Staging changed files outside -Paths. Those paths were unstaged.'
    }

    $messageFile = Join-Path $env:TEMP ("statistico-commit-" + [guid]::NewGuid().ToString('n') + '.txt')
    [System.IO.File]::WriteAllText($messageFile, $Message.Trim() + "`n")
    $commit = Invoke-Git @('commit', '-F', $messageFile)
    Remove-Item -LiteralPath $messageFile -Force -ErrorAction SilentlyContinue
    if ($commit.Code -ne 0) {
        Invoke-Git (@('reset', '-q', '--') + $relativePaths) | Out-Null
        Stop-Publish 3 "git commit failed: $($commit.Text)"
    }
    $commitId = (Invoke-Git @('rev-parse', 'HEAD')).Text.Trim()
    $parent = (Invoke-Git @('rev-parse', 'HEAD^')).Text.Trim()
    $script:Report.Commit = $commitId
    $script:Report.Implementation = 'Committed locally'
    if ($parent -ne $remoteMain) {
        Stop-Publish 4 "Commit $commitId parent is $parent, not origin/main $remoteMain. Left the commit local and did not push."
    }
    $afterCommitOthers = Get-OtherStatus $relativePaths
    if ($afterCommitOthers -ne $beforeOthers) {
        Stop-Publish 4 "Commit $commitId changed files outside -Paths. Left the commit local and did not push."
    }
    Write-Host "[publish-live] committed $commitId"

    Write-Host "[publish-live] pushing HEAD to origin/main"
    $push = Invoke-GitOrSslRetry @('push', 'origin', 'HEAD:main')
    if ($push.Code -ne 0) {
        $script:Report.Push = "Failed. Local commit $commitId was kept."
        Stop-Publish 4 "Push failed. Local commit $commitId was not rolled back and was not force-pushed. $($push.Text)"
    }
    $confirm = Invoke-GitOrSslRetry @('fetch', 'origin', 'main')
    if ($confirm.Code -ne 0) {
        $script:Report.Push = "Push command succeeded, but fetch failed. Commit $commitId"
        Stop-Publish 4 "Could not confirm origin/main after push: $($confirm.Text)"
    }
    $remoteAfter = (Invoke-Git @('rev-parse', 'origin/main')).Text.Trim()
    if ($remoteAfter -ne $commitId) {
        $script:Report.Push = "Push did not move origin/main to $commitId (origin/main is $remoteAfter)."
        Stop-Publish 4 $script:Report.Push
    }
    $script:Report.Push = "Pushed to origin/main ($remoteMain..$commitId)"
    Write-Host "[publish-live] $($script:Report.Push)"

    Write-Host "[publish-live] waiting for Deploy static content to Pages"
    $deadline = (Get-Date).AddSeconds($DeployTimeoutSeconds)
    $run = $null
    while ((Get-Date) -lt $deadline) {
        try {
            $headers = @{ 'User-Agent' = 'statistico-publish-live'; 'Accept' = 'application/vnd.github+json' }
            $uri = "https://api.github.com/repos/avibenita/avibenita.github.io/actions/runs?head_sha=$commitId&per_page=20"
            $data = Invoke-RestMethod -Uri $uri -Headers $headers
            $runs = @($data.workflow_runs | Where-Object { $_.path -eq '.github/workflows/static.yml' })
            if ($runs.Count -gt 0) {
                $run = $runs | Sort-Object { $_.created_at } -Descending | Select-Object -First 1
                Write-Host "[publish-live] deploy $($run.status) $($run.conclusion) $($run.html_url)"
                if ($run.status -eq 'completed') { break }
            } else {
                Write-Host "[publish-live] deploy run for $commitId is not listed yet"
            }
        } catch {
            Write-Host "[publish-live] deploy status request failed: $($_.Exception.Message)"
        }
        Start-Sleep -Seconds 15
    }
    if (-not $run -or $run.status -ne 'completed') {
        $script:Report.Deploy = 'Timed out waiting for Deploy static content to Pages'
        Stop-Publish 5 "$($script:Report.Deploy). Commit $commitId is on origin/main, but deployment was not confirmed."
    }
    if ($run.conclusion -ne 'success') {
        $script:Report.Deploy = "Failed ($($run.conclusion)) $($run.html_url)"
        Stop-Publish 5 "GitHub Pages workflow concluded '$($run.conclusion)': $($run.html_url)"
    }
    $script:Report.Deploy = "Succeeded $($run.html_url)"
    Write-Host "[publish-live] $($script:Report.Deploy)"

    Write-Host "[publish-live] verifying https://statistico.live"
    $liveDeadline = (Get-Date).AddSeconds($LiveTimeoutSeconds)
    $pending = New-Object System.Collections.Generic.List[string]
    foreach ($relative in $relativePaths) { $pending.Add($relative) }
    $verified = @()
    while ($pending.Count -gt 0 -and (Get-Date) -lt $liveDeadline) {
        $still = New-Object System.Collections.Generic.List[string]
        foreach ($relative in $pending) {
            # GitHub Pages deletes these folders after materialize. Commit them, and verify the public copy.
            if ($relative -match '^(specialized-tools|unused|manifests)/') {
                Write-Host "[publish-live] omitted from Pages, not fetched: $relative"
                continue
            }
            $escaped = (($relative -split '/') | ForEach-Object { [Uri]::EscapeDataString($_) }) -join '/'
            $url = ($LiveBase.TrimEnd('/')) + '/' + $escaped
            $blob = Get-BlobBytes $relative
            try {
                $live = Get-LiveBody ($url + '?v=' + [DateTimeOffset]::UtcNow.ToUnixTimeSeconds())
            } catch {
                Write-Host "[publish-live] live request failed for $url : $($_.Exception.Message)"
                $still.Add($relative)
                continue
            }
            if ($live.Status -eq 200 -and (Test-LiveMatches $live.Bytes $blob)) {
                Write-Host "[publish-live] verified $url"
                $verified += $url
            } else {
                Write-Host "[publish-live] not live yet: $relative status=$($live.Status) cache=$($live.Cache) modified=$($live.LastModified) bytes=$($live.Bytes.Length) expected=$($blob.Length)"
                $still.Add($relative)
            }
        }
        $pending = $still
        if ($pending.Count -gt 0) { Start-Sleep -Seconds 20 }
    }
    if ($pending.Count -gt 0) {
        $script:Report.Live = 'Not verified'
        $script:Report.Deploy = $script:Report.Deploy + ' Live site does not yet match the commit.'
        Stop-Publish 6 "Live verification failed for: $($pending -join ', '). The Pages workflow succeeded, but https://statistico.live is still serving different bytes. This deployment is not successful."
    }
    $script:Report.Implementation = 'Published and verified on the live website'
    $script:Report.Live = ($verified -join ', ')
    $script:Report.Issues = 'None'
    Write-Host "[publish-live] complete"
    Write-PublishReport
    exit 0
} catch {
    if (-not $script:ReportPrinted) {
        if ($script:Report.Issues -eq 'None') { $script:Report.Issues = $_.Exception.Message }
        Write-Host "[publish-live] FAIL: $($script:Report.Issues)"
        Write-Host $_.ScriptStackTrace
        Write-PublishReport
    }
    exit 1
}
