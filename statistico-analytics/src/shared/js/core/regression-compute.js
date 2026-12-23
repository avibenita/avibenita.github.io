/**
 * Pure JavaScript OLS Regression Computation
 * Computes regression coefficients, standard errors, t-values, p-values, R², F-test, etc.
 */

// ============================================================================
// MAIN OLS COMPUTATION
// ============================================================================

function computeOLS(X, Y, includeIntercept = true, alpha = 0.05, computeVIFFlag = false) {
    if (!Array.isArray(Y) || !Y.length) {
        throw new Error('The model is not estimable: the response is empty.');
    }
    const n = Y.length;
    if (!Array.isArray(X) || X.length !== n) {
        throw new Error('The model is not estimable: the design matrix does not match the response.');
    }
    const p = Array.isArray(X[0]) ? X[0].length : 0;
    for (let i = 0; i < n; i++) {
        if (!Number.isFinite(Y[i])) {
            throw new Error('The model is not estimable: the response contains a non-finite value.');
        }
        if (!Array.isArray(X[i]) || X[i].length !== p) {
            throw new Error('The model is not estimable: the design matrix is incomplete.');
        }
        for (let j = 0; j < p; j++) {
            if (!Number.isFinite(X[i][j])) {
                throw new Error('The model is not estimable: a predictor contains a non-finite value.');
            }
        }
    }

    const solved = includeIntercept ? solveWithIntercept(X, Y) : solveWithoutIntercept(X, Y);
    const beta = solved.beta;
    const XtX_inv = solved.XtX_inv;
    const k = beta.length;
    if (n < k) {
        throw new Error('The model is not estimable: fewer observations than parameters.');
    }

    const design = includeIntercept ? X.map(row => [1].concat(row)) : X.map(row => row.slice());
    const Y_fit = design.map(row => row.reduce((sum, xi, i) => sum + xi * beta[i], 0));
    const residuals = Y.map((yi, i) => yi - Y_fit[i]);
    const SSR = residuals.reduce((sum, r) => sum + r * r, 0);

    const Y_mean = Y.reduce((sum, y) => sum + y, 0) / n;
    const TSS = includeIntercept
        ? Y.reduce((sum, y) => sum + Math.pow(y - Y_mean, 2), 0)
        : Y.reduce((sum, y) => sum + y * y, 0);
    const SSE = TSS - SSR;
    const modelDF = includeIntercept ? k - 1 : k;
    const totalDF = includeIntercept ? n - 1 : n;
    const df = n - k;

    const responseVaries = TSS > 0;
    const R2 = responseVaries ? 1 - (SSR / TSS) : NaN;
    const R2_adj = responseVaries && df > 0 && totalDF > 0
        ? 1 - ((1 - R2) * totalDF / df)
        : NaN;

    const MSE = df > 0 ? SSR / df : NaN;
    const RMSE = Number.isFinite(MSE) ? Math.sqrt(MSE) : NaN;

    const SE = beta.map((_, i) => {
        if (!Number.isFinite(MSE) || !XtX_inv || !Number.isFinite(XtX_inv[i][i]) || XtX_inv[i][i] < 0) return NaN;
        return Math.sqrt(XtX_inv[i][i] * MSE);
    });
    const t_values = beta.map((b, i) => (Number.isFinite(SE[i]) && SE[i] !== 0 ? b / SE[i] : (SE[i] === 0 && b === 0 ? 0 : NaN)));
    const p_values = t_values.map(t => (df > 0 && Number.isFinite(t) ? tTwoSidedP(t, df) : NaN));
    const t_crit = df > 0 ? tInverse(alpha / 2, df) : NaN;
    const CI_lower = beta.map((b, i) => (Number.isFinite(t_crit) && Number.isFinite(SE[i]) ? b - t_crit * SE[i] : NaN));
    const CI_upper = beta.map((b, i) => (Number.isFinite(t_crit) && Number.isFinite(SE[i]) ? b + t_crit * SE[i] : NaN));

    let F_stat = NaN;
    let F_pvalue = NaN;
    if (modelDF > 0 && df > 0 && Number.isFinite(MSE) && MSE > 0 && Number.isFinite(SSE)) {
        F_stat = (SSE / modelDF) / MSE;
        F_pvalue = fUpperP(F_stat, modelDF, df);
    } else if (modelDF > 0 && df > 0 && MSE === 0 && SSE > 0) {
        F_stat = Infinity;
        F_pvalue = 0;
    }

    const AIC = SSR > 0 ? n * Math.log(SSR / n) + 2 * k : NaN;
    const BIC = SSR > 0 ? n * Math.log(SSR / n) + k * Math.log(n) : NaN;
    const VIF = computeVIFFlag ? computeVIF(X, includeIntercept) : [];

    const inferenceOk = df > 0 && responseVaries && Number.isFinite(MSE);
    let inferenceReason = '';
    if (!(df > 0)) inferenceReason = 'Residual degrees of freedom are zero, so coefficient uncertainty and the omnibus F test are undefined.';
    else if (!responseVaries) inferenceReason = 'The response does not vary, so R² and the omnibus F test are undefined.';

    return {
        coefficients: beta,
        std_errors: SE,
        t_values: t_values,
        p_values: p_values,
        CI_lower: CI_lower,
        CI_upper: CI_upper,
        R2: R2,
        R2_adj: R2_adj,
        RMSE: RMSE,
        MSE: MSE,
        F_stat: F_stat,
        F_pvalue: F_pvalue,
        AIC: AIC,
        BIC: BIC,
        TSS: TSS,
        SSR: SSR,
        SSE: SSE,
        n: n,
        k: k,
        p: p,
        df: df,
        modelDF: modelDF,
        totalDF: totalDF,
        includeIntercept: includeIntercept,
        alpha: alpha,
        residuals: residuals,
        Y_fit: Y_fit,
        XtX_inv: XtX_inv,
        VIF: VIF,
        inferenceOk: inferenceOk,
        inferenceReason: inferenceReason
    };
}

function solveWithIntercept(X, Y) {
    const n = Y.length;
    const p = X[0].length;
    const means = new Array(p).fill(0);
    let meanY = 0;
    for (let i = 0; i < n; i++) {
        meanY += Y[i];
        for (let j = 0; j < p; j++) means[j] += X[i][j];
    }
    meanY /= n;
    for (let j = 0; j < p; j++) means[j] /= n;

    if (p === 0) {
        const XtX_inv = [[1 / n]];
        return { beta: [meanY], XtX_inv: XtX_inv };
    }

    const Xc = X.map(row => row.map((value, j) => value - means[j]));
    const Yc = Y.map(value => value - meanY);
    const qr = qrLeastSquares(Xc, Yc);
    const slopes = qr.beta;
    let intercept = meanY;
    for (let j = 0; j < p; j++) intercept -= slopes[j] * means[j];
    const beta = [intercept].concat(slopes);

    const slopeInv = covarianceFromR(qr.R, qr.scales);
    const XtX_inv = Array.from({ length: p + 1 }, () => new Array(p + 1).fill(0));
    for (let i = 0; i < p; i++) {
        for (let j = 0; j < p; j++) XtX_inv[i + 1][j + 1] = slopeInv[i][j];
    }
    const invMean = new Array(p).fill(0);
    for (let i = 0; i < p; i++) {
        for (let j = 0; j < p; j++) invMean[i] += slopeInv[i][j] * means[j];
    }
    let quad = 0;
    for (let j = 0; j < p; j++) quad += means[j] * invMean[j];
    XtX_inv[0][0] = 1 / n + quad;
    for (let j = 0; j < p; j++) {
        XtX_inv[0][j + 1] = -invMean[j];
        XtX_inv[j + 1][0] = -invMean[j];
    }
    return { beta: beta, XtX_inv: XtX_inv };
}

function solveWithoutIntercept(X, Y) {
    if (!X[0].length) {
        throw new Error('Matrix is singular or near-singular');
    }
    const qr = qrLeastSquares(X, Y);
    return { beta: qr.beta, XtX_inv: covarianceFromR(qr.R, qr.scales) };
}

function qrLeastSquares(X, y) {
    const n = X.length;
    const p = X[0].length;
    const A = X.map(row => row.slice());
    const scales = new Array(p);
    for (let j = 0; j < p; j++) {
        let ss = 0;
        for (let i = 0; i < n; i++) ss += A[i][j] * A[i][j];
        const scale = Math.sqrt(ss);
        if (!(scale > 0) || !Number.isFinite(scale)) {
            throw new Error('Matrix is singular or near-singular');
        }
        scales[j] = scale;
        for (let i = 0; i < n; i++) A[i][j] /= scale;
    }

    const b = y.slice();
    const R = Array.from({ length: p }, () => new Array(p).fill(0));
    for (let k = 0; k < p; k++) {
        let normSq = 0;
        for (let i = k; i < n; i++) normSq += A[i][k] * A[i][k];
        const norm = Math.sqrt(normSq);
        if (!(norm > 1e-12) || !Number.isFinite(norm)) {
            throw new Error('Matrix is singular or near-singular');
        }
        const akk = A[k][k];
        const alpha = akk >= 0 ? -norm : norm;
        const v0 = akk - alpha;
        const v = new Array(n - k);
        v[0] = v0;
        for (let i = k + 1; i < n; i++) v[i - k] = A[i][k];
        let vNormSq = v0 * v0;
        for (let i = 1; i < v.length; i++) vNormSq += v[i] * v[i];
        if (!(vNormSq > 0)) {
            throw new Error('Matrix is singular or near-singular');
        }
        for (let j = k; j < p; j++) {
            let dot = v0 * A[k][j];
            for (let i = k + 1; i < n; i++) dot += v[i - k] * A[i][j];
            const factor = 2 * dot / vNormSq;
            A[k][j] -= factor * v0;
            for (let i = k + 1; i < n; i++) A[i][j] -= factor * v[i - k];
        }
        let dotB = v0 * b[k];
        for (let i = k + 1; i < n; i++) dotB += v[i - k] * b[i];
        const factorB = 2 * dotB / vNormSq;
        b[k] -= factorB * v0;
        for (let i = k + 1; i < n; i++) b[i] -= factorB * v[i - k];
        A[k][k] = alpha;
        for (let i = k + 1; i < n; i++) A[i][k] = 0;
    }

    let maxDiag = 0;
    for (let j = 0; j < p; j++) {
        R[j][j] = A[j][j];
        maxDiag = Math.max(maxDiag, Math.abs(R[j][j]));
        for (let k = j + 1; k < p; k++) R[j][k] = A[j][k];
    }
    const tol = Math.max(n, p) * 1e-12 * Math.max(1, maxDiag);
    for (let j = 0; j < p; j++) {
        if (!(Math.abs(R[j][j]) > tol)) {
            throw new Error('Matrix is singular or near-singular');
        }
    }

    const scaled = new Array(p).fill(0);
    for (let j = p - 1; j >= 0; j--) {
        let acc = b[j];
        for (let k = j + 1; k < p; k++) acc -= R[j][k] * scaled[k];
        scaled[j] = acc / R[j][j];
    }
    const beta = scaled.map((value, j) => value / scales[j]);
    return { beta: beta, R: R, scales: scales };
}

function covarianceFromR(R, scales) {
    const p = R.length;
    const Rinv = invertUpper(R);
    const scaled = Array.from({ length: p }, () => new Array(p).fill(0));
    for (let i = 0; i < p; i++) {
        for (let j = 0; j < p; j++) {
            let sum = 0;
            for (let k = Math.max(i, j); k < p; k++) sum += Rinv[i][k] * Rinv[j][k];
            scaled[i][j] = sum;
        }
    }
    const inv = Array.from({ length: p }, () => new Array(p).fill(0));
    for (let i = 0; i < p; i++) {
        for (let j = 0; j < p; j++) inv[i][j] = scaled[i][j] / (scales[i] * scales[j]);
    }
    return inv;
}

function invertUpper(R) {
    const p = R.length;
    const inv = Array.from({ length: p }, () => new Array(p).fill(0));
    for (let j = p - 1; j >= 0; j--) {
        inv[j][j] = 1 / R[j][j];
        for (let i = j - 1; i >= 0; i--) {
            let sum = 0;
            for (let k = i + 1; k <= j; k++) sum += R[i][k] * inv[k][j];
            inv[i][j] = -sum / R[i][i];
        }
    }
    return inv;
}

// ============================================================================
// VIF COMPUTATION
// ============================================================================

function computeVIF(X, includeIntercept) {
    if (!X.length || !X[0] || X[0].length <= 1) {
        return [];
    }

    const VIF = [];
    for (let j = 0; j < X[0].length; j++) {
        try {
            const X_j = X.map(row => row[j]);
            const X_minus_j = X.map(row => row.filter((_, idx) => idx !== j));
            if (!X_minus_j[0].length) {
                VIF.push(NaN);
                continue;
            }
            // Keep the previous auxiliary definition: centered R² from a
            // no-intercept fit of this predictor on the others.
            const fit = computeOLS(X_minus_j, X_j, false, 0.05);
            const mean = X_j.reduce((sum, value) => sum + value, 0) / X_j.length;
            const tss = X_j.reduce((sum, value) => sum + Math.pow(value - mean, 2), 0);
            const R2_j = tss > 0 ? 1 - fit.SSR / tss : NaN;
            const vif = !(R2_j < 1) ? Infinity : 1 / (1 - R2_j);
            VIF.push(vif);
        } catch (e) {
            VIF.push(NaN);
        }
    }

    return VIF;
}

// ============================================================================
// MATRIX OPERATIONS
// ============================================================================

function transpose(matrix) {
    return matrix[0].map((_, colIndex) => matrix.map(row => row[colIndex]));
}

function matrixMultiply(A, B) {
    const result = [];
    for (let i = 0; i < A.length; i++) {
        result[i] = [];
        for (let j = 0; j < B[0].length; j++) {
            let sum = 0;
            for (let k = 0; k < A[0].length; k++) {
                sum += A[i][k] * B[k][j];
            }
            result[i][j] = sum;
        }
    }
    return result;
}

function matrixInverse(matrix) {
    const n = matrix.length;
    const augmented = matrix.map((row, i) => [
        ...row,
        ...Array(n).fill(0).map((_, j) => i === j ? 1 : 0)
    ]);

    for (let i = 0; i < n; i++) {
        let maxRow = i;
        for (let k = i + 1; k < n; k++) {
            if (Math.abs(augmented[k][i]) > Math.abs(augmented[maxRow][i])) {
                maxRow = k;
            }
        }
        [augmented[i], augmented[maxRow]] = [augmented[maxRow], augmented[i]];

        const divisor = augmented[i][i];
        if (Math.abs(divisor) < 1e-10) {
            throw new Error('Matrix is singular or near-singular');
        }

        for (let j = 0; j < 2 * n; j++) {
            augmented[i][j] /= divisor;
        }

        for (let k = 0; k < n; k++) {
            if (k !== i) {
                const factor = augmented[k][i];
                for (let j = 0; j < 2 * n; j++) {
                    augmented[k][j] -= factor * augmented[i][j];
                }
            }
        }
    }

    return augmented.map(row => row.slice(n));
}

// ============================================================================
// STATISTICAL FUNCTIONS
// ============================================================================

function tCDF(t, df) {
    if (!Number.isFinite(t) || !(df > 0)) return NaN;
    if (t === 0) return 0.5;
    const tail = 0.5 * tTwoSidedP(t, df);
    return t > 0 ? 1 - tail : tail;
}

function tTwoSidedP(t, df) {
    if (!Number.isFinite(t) || !(df > 0)) return NaN;
    const x = df / (df + t * t);
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    return regularizedIncompleteBeta(df / 2, 0.5, x);
}

function tInverse(p, df) {
    let t = 2;
    for (let i = 0; i < 50; i++) {
        const cdf = tCDF(t, df);
        const pdf = Math.pow(1 + t * t / df, -(df + 1) / 2);
        const delta = (cdf - (1 - p)) / pdf;
        t -= delta;
        if (Math.abs(delta) < 1e-10) break;
    }
    return Math.abs(t);
}

function fCDF(f, df1, df2) {
    if (!Number.isFinite(f) || !(df1 > 0) || !(df2 > 0)) return NaN;
    if (f <= 0) return 0;
    return 1 - fUpperP(f, df1, df2);
}

function fUpperP(f, df1, df2) {
    if (!Number.isFinite(f) || !(df1 > 0) || !(df2 > 0)) return NaN;
    if (f <= 0) return 1;
    if (!Number.isFinite(f)) return 0;
    const x = df2 / (df2 + df1 * f);
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    return regularizedIncompleteBeta(df2 / 2, df1 / 2, x);
}

function regularizedIncompleteBeta(a, b, x) {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    if (x > (a + 1) / (a + b + 2)) {
        return 1 - regularizedIncompleteBeta(b, a, 1 - x);
    }
    const lbeta = lgammaReg(a) + lgammaReg(b) - lgammaReg(a + b);
    const front = Math.exp(Math.log(x) * a + Math.log(1 - x) * b - lbeta) / a;
    return front * betaCF(a, b, x);
}

function betaCF(a, b, x) {
    const MAXIT = 300, EPS = 3e-14, FPMIN = 1e-30;
    const qab = a + b, qap = a + 1, qam = a - 1;
    let c = 1, d = 1 - qab * x / qap;
    if (Math.abs(d) < FPMIN) d = FPMIN;
    d = 1 / d;
    let h = d;
    for (let m = 1; m <= MAXIT; m++) {
        const m2 = 2 * m;
        let aa = m * (b - m) * x / ((qam + m2) * (a + m2));
        d = 1 + aa * d; if (Math.abs(d) < FPMIN) d = FPMIN;
        c = 1 + aa / c; if (Math.abs(c) < FPMIN) c = FPMIN;
        d = 1 / d; h *= d * c;
        aa = -(a + m) * (qab + m) * x / ((a + m2) * (qap + m2));
        d = 1 + aa * d; if (Math.abs(d) < FPMIN) d = FPMIN;
        c = 1 + aa / c; if (Math.abs(c) < FPMIN) c = FPMIN;
        d = 1 / d;
        const del = d * c;
        h *= del;
        if (Math.abs(del - 1) < EPS) break;
    }
    return h;
}

function lgammaReg(z) {
    const g = 7;
    const c = [0.99999999999980993, 676.5203681218851, -1259.1392167224028,
        771.32342877765313, -176.61502916214059, 12.507343278686905,
        -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
    if (z < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * z)) - lgammaReg(1 - z);
    z -= 1;
    let x = c[0];
    for (let i = 1; i < g + 2; i++) x += c[i] / (z + i);
    const t = z + g + 0.5;
    return 0.5 * Math.log(2 * Math.PI) + (z + 0.5) * Math.log(t) - t + Math.log(x);
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        computeOLS,
        computeVIF,
        transpose,
        matrixMultiply,
        matrixInverse,
        tInverse,
        tCDF,
        tTwoSidedP,
        fCDF,
        fUpperP
    };
}
