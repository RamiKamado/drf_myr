const elEOMaxDepth = document.getElementById("eo_max_depth");
const elEOMaxNumber = document.getElementById("eo_max_number");
const elEONiss = document.getElementById("eo_niss");
const elRZPUse = document.getElementById("rzp_use");
const SPECIAL_RZP_TYPES = [
    { id: "6e4c",   drmClass: "6e4c", label: "6e4c: R U2 L" },
    { id: "8e7c",   drmClass: "8e7c", label: "8e7c: R U L" },
    { id: "8e8c",   drmClass: "8e8c", label: "8e8c: R L" },
    { id: "4e7c",   drmClass: "4e7c", label: "4e7c: R U D2 R" },
    { id: "6e3c",   drmClass: "6e3c", label: "6e3c: R U D2 L" },
    { id: "4e5c_1", drmClass: "4e5c", label: "4e5c: R U F2 R" },
    { id: "4e5c_2", drmClass: "4e5c", label: "4e5c: R U' F2 R" },
    { id: "4e5c_3", drmClass: "4e5c", label: "4e5c: R F2 U R" },
    { id: "4e5c_4", drmClass: "4e5c", label: "4e5c: R F2 U' R" },
    { id: "4e6c_1", drmClass: "4e6c", label: "4e6c: R U D R" },
    { id: "4e6c_2", drmClass: "4e6c", label: "4e6c: R U' D R" },
    { id: "4e3c_1",  drmClass: "4e3c", label: "4e3c: R U' F2 B2 L" },
    { id: "4e3c_2",  drmClass: "4e3c", label: "4e3c: R U L D2 L" },
    { id: "4e3c_3",  drmClass: "4e3c", label: "4e3c: R F2 B2 U' L" },
    { id: "4e3c_4",  drmClass: "4e3c", label: "4e3c: R U L U2 R" },
    { id: "4e3c_5",  drmClass: "4e3c", label: "4e3c: R U F2 D2 L" },
    { id: "4e3c_6",  drmClass: "4e3c", label: "4e3c: R D' R U' R" },
    { id: "4e3c_7",  drmClass: "4e3c", label: "4e3c: R F2 R D R" },
    { id: "4e3c_8",  drmClass: "4e3c", label: "4e3c: R U F2 U2 R" },
    { id: "4e3c_9",  drmClass: "4e3c", label: "4e3c: R U2 B2 U R" },
    { id: "4e3c_10", drmClass: "4e3c", label: "4e3c: R U2 L U R" },
    { id: "4e3c_11", drmClass: "4e3c", label: "4e3c: R' U' R' U' R" },
];
// isSpecialRZP() でのバッジ/塗りつぶし判定に使う。チェックボックスID(サブバリエーション)ではなく
// badEdge/badCorner分類(rzp.DRm)そのものの一覧。
const SPECIAL_RZP_DRM_CLASSES = new Set(SPECIAL_RZP_TYPES.map(t => t.drmClass));
const elSpecialRZP = {};
for (const t of SPECIAL_RZP_TYPES) {
    elSpecialRZP[t.id] = document.getElementById("special_rzp_"+t.id);
}
const elRZP = document.getElementById("rzp");
const elARUse = document.getElementById("ar_use");
const elAR = document.getElementById("ar");
const elARMaxDepth = document.getElementById("ar_max_depth");
const elARMaxNumber = document.getElementById("ar_max_number");
const elARNiss = document.getElementById("ar_niss");
const elRZPMaxDepth = document.getElementById("rzp_max_depth");
const elRZPStep = document.getElementById("rzp_step");     // RZP の段だけの最大手数(99 = 制限なし)
const elRZPMaxNumber = document.getElementById("rzp_max_number");
const elRZPNiss = document.getElementById("rzp_niss");
const elDRMaxDepth = document.getElementById("dr_max_depth");
const elDRMaxNumber = document.getElementById("dr_max_number");
const elDRNiss = document.getElementById("dr_niss");
const elRestrictTriggerForm = document.getElementById("restrict_trigger_form");
const elShowShortestDROnly = document.getElementById("show_shortest_dr_only");
const elProbFilterUse = document.getElementById("prob_filter_use");
const elProbFilterMode = document.getElementById("prob_filter_mode");
const elProbFilterThreshold = document.getElementById("prob_filter_threshold");
const elHideRedundantEO = document.getElementById("hide_redundant_eo");
const DR_CASES = ["0c0", "0c3", "0c4", "4a1", "4a2", "4a3", "4a4", "4b2", "4b3", "4b4", "4b5", "2c3", "2c4", "2c5"];
const elDRCase = {};
for (const c of DR_CASES) {
    elDRCase[c] = document.getElementById("dr_case_"+c);
}
const elShowBestPerEO = document.getElementById("show_best_per_eo");
const elShowBestPerEORZP = document.getElementById("show_best_per_eo_rzp");
const elFinishMaxDepth = document.getElementById("finish_max_depth");
const elMaxHTR = document.getElementById("max_htr");
const elHTRBreaking = document.getElementById("htr_breaking");
const elDeepLevel = document.getElementById("deep_level");
const elWideLevel = document.getElementById("wide_level");
const elMaxLS = document.getElementById("max_ls");
const elMaxFin = document.getElementById("max_fin");
// 手数の上限の選択肢(0 = 制限なし)
function fillMoveLimit(el) {
    el.add(new Option("—", "0"));
    for (let i=10; i<=40; i++) el.add(new Option("≤ "+i, ""+i));
}
const elReset = document.getElementById("reset");
const elRandom = document.getElementById("random");
const elInput = document.getElementById("input");
const elStart = document.getElementById("start");
const elStop = document.getElementById("stop");
const elParse = document.getElementById("parse");
const elScramble = document.getElementById("scramble");
const elVisualize = document.getElementById("visualize");
const elCanvas = document.getElementById("canvas");
const elProgress = document.getElementById("progress");
const elEODepth = document.getElementById("eo_depth");
const elEODepthNum = document.getElementById("eo_depth_num");
const elEONumber = document.getElementById("eo_number");
const elEONumberNum = document.getElementById("eo_number_num");
const elEONumberDepths = document.getElementById("eo_number_depths");
const elEOHiddenNum = document.getElementById("eo_hidden_num");
const elRZPDepth = document.getElementById("rzp_depth");
const elRZPDepthNum = document.getElementById("rzp_depth_num");
const elRZPNumber = document.getElementById("rzp_number");
const elRZPNumberNum = document.getElementById("rzp_number_num");
const elRZPHiddenNum = document.getElementById("rzp_hidden_num");
const elDRDepth = document.getElementById("dr_depth");
const elDRDepthNum = document.getElementById("dr_depth_num");
const elDRNumber = document.getElementById("dr_number");
const elDRNumberNum = document.getElementById("dr_number_num");
const elDRNumberSubsets = document.getElementById("dr_number_subsets");
const elDRUniqueNum = document.getElementById("dr_unique_num");
const elSolution = document.getElementById("solution");
const elSolutionMoves = document.getElementById("solution_moves");
const elSolutionMovesNum = document.getElementById("solution_moves_num");
const elSolutionPre = document.getElementById("solution_pre");
const elBestPerEO = document.getElementById("best_per_eo");
const elBestPerEOList = document.getElementById("best_per_eo_list");
const elBestPerEORZP = document.getElementById("best_per_eo_rzp");
const elBestPerEORZPList = document.getElementById("best_per_eo_rzp_list");
const elDRsTitle = document.getElementById("drs_title");
const elDRs = document.getElementById("drs");
const elEOListDetails = document.getElementById("eo_list_details");
const elEOListContent = document.getElementById("eo_list_content");
const elRZPListDetails = document.getElementById("rzp_list_details");
const elRZPListContent = document.getElementById("rzp_list_content");


function probabilityBadgeColor(p) {
    if (p <= 0) return "rgb(127,140,141)"; // 0% = グレー
    const red = [231, 76, 60];
    const yellow = [241, 196, 15];
    const green = [39, 174, 96];
    let t, c1, c2;
    if (p <= 50) {
        t = p / 50;
        c1 = red; c2 = yellow;
    } else {
        t = (p - 50) / 50;
        c1 = yellow; c2 = green;
    }
    const r = Math.round(c1[0] + (c2[0]-c1[0])*t);
    const g = Math.round(c1[1] + (c2[1]-c1[1])*t);
    const b = Math.round(c1[2] + (c2[2]-c1[2])*t);
    return `rgb(${r},${g},${b})`;
}

// 背景色が明るい(黄色付近)ときは文字を黒にして読みやすくする。
function badgeTextColor(rgb) {
    const m = rgb.match(/\d+/g);
    if (!m || m.length<3) return "white";
    const [r, g, b] = m.map(Number);
    return (0.299*r + 0.587*g + 0.114*b) > 160 ? "#363636" : "white";
}

// 確率バッジ。値はワーカーが設定の手数・方式で計算した rzp.prob[side]。
//  5手: 実測の% / 6手・7手: シートの10%刻みで満たす最大の% (0 = 10%未満)
function probLabel(prob, side) {
    const v = prob[side];
    if (prob.moves==5) {
        return v===null ? "no data" : v.toFixed(1)+"%";
    }
    return v>0 ? "≥"+v+"%" : "<10%";
}
function probModeLabel(prob) {
    return `${prob.moves}手以内で DR (${prob.mode=="pair" ? "ペア数" : "ペア数＋ARM"}${prob.moves==5 ? ", 実測" : ", 10%刻み"})`;
}
function probBadgeHtml(prob, side) {
    const v = prob[side];
    if (v===null) {
        return `<span class="tag" style="background-color:#bbbbbb;color:white;" title="${probModeLabel(prob)}">${prob.moves}-moves: no data</span>`;
    }
    const color = probabilityBadgeColor(v);
    return `<span class="tag" style="background-color:${color};color:${badgeTextColor(color)};" title="${probModeLabel(prob)}">${prob.moves}-moves: ${probLabel(prob, side)}</span>`;
}
function probText(prob, side) {
    return ` [${prob.moves}-moves: ${probLabel(prob, side)}]`;
}

// ルート表示の1段(EO / RZP / DR / finish)。
//  1行目: 手順・段階名・手数・タグ
//  2行目以降: 情報(項目の途中では改行しない)
//  RZP は normal / inverse を1行ずつ
// DR の subset の目安。良: 12手以下 + 浅い探索をする subset / 重い: HTR まで長くなりやすい subset
//  コーナーの bad が5個以上のときは反対の軸から見た数(コーナー・エッジとも 8 から引く)にそろえる
const GOOD_SUBSETS = {"4a1": ["4e"], "4a2": ["4e"], "4b2": ["2e"], "2c3": ["2e", "4e"]};
const BAD_SUBSETS = new Set(["0c3", "0c4", "4a4", "4b4", "4b5", "2c5"]);
function drQuality(dr) {
    if (BAD_SUBSETS.has(dr.htrSubset)) return "bad";
    if (dr.moves+dr.rzp.moves+dr.rzp.eo.moves>12) return "";
    if (dr.htrSubset=="0c0") return "good";
    const m = dr.HTRm.match(/^(\d+)e(\d+)c$/);
    if (!m) return "";
    let e = +m[1];
    const c = +m[2];
    if (c>4) e = 8-e;
    if (c==4) e = Math.min(e, 8-e);
    return (GOOD_SUBSETS[dr.htrSubset] || []).includes(e+"e") ? "good" : "";
}
// RZP を続ける(スイッチする)価値の目安(ARM+Pairs)。ペア数ごとの ARM の一覧("21" = AR-2c1e)
const ARM_PAIRS = {
    "4e4c": {4: "*", 3: "*", 2: ["10", "11", "20", "21", "31", "32", "42"], 1: ["21"], 0: ["42"]},
    "2e4c": {4: "*", 3: "*", 2: "*", 1: ["10", "11", "21", "31", "41"]},
    "8e7c": {6: "*", 5: "*", 4: ["21", "31", "43"]},
};
function armPairsOK(drm, arm, pair) {
    const t = ARM_PAIRS[drm] && ARM_PAIRS[drm][pair];
    const m = arm && arm.match(/^(\d+)e(\d+)c$/);
    if (!t || !m) return false;
    return t=="*" || t.includes(m[2]+m[1]);
}
function nodeHtml({moves, kind, count, tags = [], metas = [], sides = [], extra = "", cls = ""}) {
    let h = `<div class="node node-${kind.toLowerCase().replace(/[^a-z]/g, "")} ${cls}">`;
    h += `<div class="node-main">`;
    h += moves ? `<span class="mv">${moves}</span>` : `<span class="mv mv-empty">—</span>`;
    h += `<span class="kind">${kind}</span>`;
    if (count) {
        h += `<span class="cnt">${count}</span>`;
    }
    for (const t of tags) {
        h += t;
    }
    h += `</div>`;
    for (const row of metas) {
        if (row.length>0) {
            h += `<div class="node-meta">${row.map(x => `<span>${x}</span>`).join("")}</div>`;
        }
    }
    if (sides.length>0) {
        h += `<div class="node-sides">`;
        for (const sd of sides) {
            h += `<div class="side"><span class="side-name">${sd.name}</span>${sd.items.map(x => `<span>${x}</span>`).join("")}</div>`;
        }
        h += `</div>`;
    }
    return h+extra+`</div>`;
}

const configVersion = 1;
const BAD_EDGE_COLORS = {
    0: "#363636",
    2: "#f5a623",
    4: "#e53e3e",
    6: "#38a169",
    8: "#3182ce",
    10: "#9b59b6",
    12: "#7f8c8d",
};
function badEdgeProgressionHtml(progression) {
    return progression.map(n => {
        const color = BAD_EDGE_COLORS[n] || "#363636";
        return `<span class="tag" style="background-color:${color};color:white;">${n} Bad</span>`;
    }).join('<span class="arrow">→</span>');
}
// search()実行のたびに、その時点のdrGroups/drMinMovesByParentを閉じ込めた関数に差し替えられる。
// チェックボックスのトグル(再検索なし)から呼び出せるようにモジュールスコープに置いている。
let refreshShortestDRFilter = () => {};

let config;
{
    let c = null; try { c = localStorage.getItem("dr_finder"); } catch (e) {}
    if (c) {
        try { config = JSON.parse(c); } catch (e) { config = {}; }
        if (!config.version || config.version<configVersion) {
            config = undefined;
        }
    }
    if (!config) {
        config = {
            eo_max_depth: 5,
            eo_max_number: 256,
            eo_niss: "always",
            rzp_use: true,
            special_rzp_types: ["6e4c", "8e7c", "8e8c"],
            rzp_max_depth: 5,
            rzp_max_number: 256,
            rzp_niss: "before",
            dr_max_depth: 11,
            dr_max_number: 256,
            dr_niss: "before",
            restrict_trigger_form: true,
            show_shortest_dr_only: false,
            prob_filter_use: false,
            prob_filter_mode: "7_pair",
            prob_filter_threshold: 50,
            hide_redundant_eo: true,
            dr_cases: DR_CASES.slice(),
            show_best_per_eo: false,
            show_best_per_eo_rzp: false,
            finish_max_depth: 16,
        };
    }
    if (config.special_rzp_types === undefined) {
        // 旧バージョン（単一チェックボックス）からの移行
        if (config.special_rzp_use !== undefined) {
            config.special_rzp_types = config.special_rzp_use ? ["6e4c", "8e7c", "8e8c"] : [];
            delete config.special_rzp_use;
        } else {
            config.special_rzp_types = [];
        }
    }
    if (config.restrict_trigger_form === undefined) {
        config.restrict_trigger_form = false;
    }
    if (config.show_shortest_dr_only === undefined) {
        config.show_shortest_dr_only = false;
    }
    if (config.prob_filter_use === undefined) {
        config.prob_filter_use = false;
    }
    if (config.prob_filter_mode === undefined) {
        config.prob_filter_mode = "7_pair";
    }
    if (config.prob_filter_threshold === undefined) {
        config.prob_filter_threshold = 50;
    }
    if (config.hide_redundant_eo === undefined) {
        config.hide_redundant_eo = false;
    }
    if (config.dr_cases === undefined) {
        config.dr_cases = DR_CASES.slice();
    }
    if (config.show_best_per_eo === undefined) {
        config.show_best_per_eo = false;
    }
    if (config.show_best_per_eo_rzp === undefined) {
        config.show_best_per_eo_rzp = false;
    }
}

function addAllOption(select) {
    const o = document.createElement("option");
    o.value = "0";
    o.textContent = "All";
    select.appendChild(o);
}

for (let i=0; i<=8; i++) {
    const o = document.createElement("option");
    o.value = ""+i;
    o.textContent = ""+i;
    elEOMaxDepth.appendChild(o);
}
elEOMaxDepth.value = ""+config.eo_max_depth;

for (let i=1; i<=256; i*=2) {
    const o = document.createElement("option");
    o.value = ""+i;
    o.textContent = ""+i;
    elEOMaxNumber.appendChild(o);
}
addAllOption(elEOMaxNumber);
elEOMaxNumber.value = ""+config.eo_max_number;

elEONiss.value = config.eo_niss;

elRZPUse.checked = config.rzp_use;
elRZP.style.display = elRZPUse.checked?"":"none";
// AR(後から追加した設定。保存されていなければ既定値)
if (config.ar_use===undefined) config.ar_use = true;
if (config.ar_max_depth===undefined) config.ar_max_depth = 5;
if (config.ar_max_number===undefined) config.ar_max_number = 64;
if (config.ar_niss===undefined) config.ar_niss = "before";
elARUse.checked = config.ar_use;
elAR.style.display = elARUse.checked?"":"none";
for (let i=0; i<=10; i++) elARMaxDepth.add(new Option(""+i, ""+i));
elARMaxDepth.value = ""+config.ar_max_depth;
for (let i=1; i<=1024; i*=2) elARMaxNumber.add(new Option(""+i, ""+i));
addAllOption(elARMaxNumber);
elARMaxNumber.value = ""+config.ar_max_number;
elARNiss.value = config.ar_niss;
for (const t of SPECIAL_RZP_TYPES) {
    elSpecialRZP[t.id].checked = config.special_rzp_types.includes(t.id);
}

for (let i=0; i<=10; i++) {
    const o = document.createElement("option");
    o.value = ""+i;
    o.textContent = ""+i;
    elRZPMaxDepth.appendChild(o);
}
elRZPMaxDepth.value = ""+config.rzp_max_depth;

elRZPStep.add(new Option("—", "99"));
for (let i=0; i<=8; i++) elRZPStep.add(new Option(""+i, ""+i));
elRZPStep.value = ""+(config.rzp_step===undefined ? 99 : config.rzp_step);
if (elRZPStep.value=="") elRZPStep.value = "99";

for (let i=1; i<=1024; i*=2) {
    const o = document.createElement("option");
    o.value = ""+i;
    o.textContent = ""+i;
    elRZPMaxNumber.appendChild(o);
}
addAllOption(elRZPMaxNumber);
elRZPMaxNumber.value = ""+config.rzp_max_number;

elRZPNiss.value = config.rzp_niss;

for (let i=0; i<=16; i++) {
    const o = document.createElement("option");
    o.value = ""+i;
    o.textContent = ""+i;
    elDRMaxDepth.appendChild(o);
}
elDRMaxDepth.value = ""+config.dr_max_depth;

for (let i=1; i<=1024; i*=2) {
    const o = document.createElement("option");
    o.value = ""+i;
    o.textContent = ""+i;
    elDRMaxNumber.appendChild(o);
}
addAllOption(elDRMaxNumber);
elDRMaxNumber.value = ""+config.dr_max_number;

elDRNiss.value = config.dr_niss;
elRestrictTriggerForm.checked = config.restrict_trigger_form;
elHTRBreaking.checked = !!config.htr_breaking;
elDeepLevel.value = ""+(config.deep_level===undefined ? 10000 : config.deep_level);
if (elDeepLevel.value=="") elDeepLevel.value = "10000";
elWideLevel.value = ""+(config.wide_level===undefined ? 1 : config.wide_level);
if (elWideLevel.value=="") elWideLevel.value = "1";
elShowShortestDROnly.checked = config.show_shortest_dr_only;
elProbFilterUse.checked = config.prob_filter_use;
elProbFilterMode.value = config.prob_filter_mode;
for (let i=10; i<=100; i+=10) {
    const o = document.createElement("option");
    o.value = ""+i;
    o.textContent = "≥"+i+"%";
    elProbFilterThreshold.appendChild(o);
}
elProbFilterThreshold.value = ""+config.prob_filter_threshold;
elHideRedundantEO.checked = config.hide_redundant_eo;
for (const c of DR_CASES) {
    elDRCase[c].checked = config.dr_cases.includes(c);
}
elShowBestPerEO.checked = config.show_best_per_eo;
elShowBestPerEORZP.checked = config.show_best_per_eo_rzp;

for (let i=0; i<=18; i++) {
    const o = document.createElement("option");
    o.value = ""+i;
    o.textContent = ""+i;
    elFinishMaxDepth.appendChild(o);
}
elFinishMaxDepth.value = ""+config.finish_max_depth;
for (const [el, k] of [[elMaxHTR, "max_htr"], [elMaxLS, "max_ls"], [elMaxFin, "max_fin"]]) {
    fillMoveLimit(el);
    el.value = ""+(config[k] || 0);
}

class Cube {
/*
          0  1  2
          3  4  5
          6  7  8
 9 10 11 18 19 20 27 28 29 36 37 38
12 13 14 21 22 23 30 31 32 39 40 41
15 16 17 24 25 26 33 34 35 42 43 44
         45 46 47
         48 49 50
         51 52 53
*/
    constructor() {
        this.F = [];
        for (let i=0; i<9; i++) {
            this.F.push("U");
        }
        for (let i=0; i<9; i++) {
            this.F.push("L");
        }
        for (let i=0; i<9; i++) {
            this.F.push("F");
        }
        for (let i=0; i<9; i++) {
            this.F.push("R");
        }
        for (let i=0; i<9; i++) {
            this.F.push("B");
        }
        for (let i=0; i<9; i++) {
            this.F.push("D");
        }
    }

    move(m) {
        if (Array.isArray(m)) {
            for (let c of m) {
                this.move(c);
            }
            return;
        }

        if (m.length>=2) {
            if (m[1]=="2") {
                for (let i=0; i<2; i++) {
                    this.move(m[0]);
                }
            }
            if (m[1]=="'") {
                for (let i=0; i<3; i++) {
                    this.move(m[0]);
                }
            }
            return;
        }

        const rotate = (a, b, c, d) => {
            let t = this.F[d];
            this.F[d] = this.F[c];
            this.F[c] = this.F[b];
            this.F[b] = this.F[a];
            this.F[a] = t;
        }

        if (m=="F") {
            rotate(19, 23, 25, 21);
            rotate( 7, 30, 46, 14);
            rotate(18, 20, 26, 24);
            rotate( 6, 27, 47, 17);
            rotate(11,  8, 33, 45);
        }
        if (m=="B") {
            rotate(37, 41, 43, 39);
            rotate( 1, 12, 52, 32);
            rotate(36, 38, 44, 42);
            rotate( 2,  9, 51, 35);
            rotate(29,  0, 15, 53);
        }
        if (m=="R") {
            rotate(28, 32, 34, 30);
            rotate( 5, 39, 50, 23);
            rotate(27, 29, 35, 33);
            rotate( 8, 36, 53, 26);
            rotate(20,  2, 42, 47);
        }
        if (m=="L") {
            rotate(10, 14, 16, 12);
            rotate( 3, 21, 48, 41);
            rotate( 9, 11, 17, 15);
            rotate( 0, 18, 45, 44);
            rotate( 38, 6, 24, 51);
        }
        if (m=="U") {
            rotate( 1,  5,  7,  3);
            rotate(37, 28, 19, 10);
            rotate( 0,  2,  8,  6);
            rotate(38, 29, 20, 11);
            rotate( 9, 36, 27, 18);
        }
        if (m=="D") {
            rotate(46, 50, 52, 48);
            rotate(25, 34, 43, 16);
            rotate(45, 47, 53, 51);
            rotate(24, 33, 42, 15);
            rotate(17, 26, 35, 44);
        }
        if (m=="M") {
            rotate( 4, 22, 49, 40);
            rotate( 1, 19, 46, 43);
            rotate( 7, 25, 52, 37);
        }
        if (m=="S") {
            rotate( 4, 31, 49, 13);
            rotate( 3, 28, 50, 16);
            rotate( 5, 34, 48, 10);
        }
        if (m=="E") {
            rotate(13, 22, 31, 40);
            rotate(12, 21, 30, 39);
            rotate(14, 23, 32, 41);
        }
    }
}

function reverse(moves) {
    const rev = [];
    for (let i=moves.length-1; i>=0; i--) {
        if (moves[i].length==1) {
            rev.push(moves[i][0]+"'");
        } else if (moves[i][1]=="2") {
            rev.push(moves[i]);
        } else if (moves[i][1]=="'") {
            rev.push(moves[i][0]);
        }
    }
    return rev;
}

// ワーカーは使い回す。探索表の作成(約1秒)はワーカー起動時の1回だけで済む。
// 探索中に条件が変わったときだけ、作り直して前の探索を止める。
// EDH と non-EDH は別々のワーカーで並列に探す(non-EDH は workerX)。
let worker, workerX;
let workerBusy = false;
let pendingEnds = 0;
function startWorker() {
    if (worker) {
        worker.terminate();
    }
    if (workerX) {
        workerX.terminate();
    }
    worker = new Worker("worker.js?v=20261229b");
    workerX = new Worker("worker.js?v=20261229b");
    workerBusy = false;
}

// 件数上限: 0 は「All(無制限)」。
const toLimit = n => n==0 ? Infinity : n;

let suppressSearch = false;   // プリセットを読み込む間は探索しない
function search() {
    if (suppressSearch) return;
    eoMaxDepth = +elEOMaxDepth.value,
    eoMaxNumber = +elEOMaxNumber.value,
    eoNiss = elEONiss.value,
    rzpUse = elRZPUse.checked,
    specialRZPTypes = SPECIAL_RZP_TYPES.filter(t => elSpecialRZP[t.id].checked).map(t => t.id),
    rzpMaxDepth = +elRZPMaxDepth.value,
    rzpMaxNumber = +elRZPMaxNumber.value,
    rzpNiss = elRZPNiss.value,
    drMaxDepth = +elDRMaxDepth.value,
    drMaxNumber = +elDRMaxNumber.value,
    drNiss = elDRNiss.value,
    restrictTriggerForm = elRestrictTriggerForm.checked,
    showShortestDROnly = elShowShortestDROnly.checked,
    probFilterUse = elProbFilterUse.checked,
    probFilterMode = elProbFilterMode.value,
    probFilterThreshold = +elProbFilterThreshold.value,
    hideRedundantEO = elHideRedundantEO.checked,
    drCases = DR_CASES.filter(c => elDRCase[c].checked),
    showBestPerEO = elShowBestPerEO.checked,
    showBestPerEORZP = elShowBestPerEORZP.checked,
    finishMaxDepth = +elFinishMaxDepth.value;

    try { localStorage.setItem("dr_finder", JSON.stringify({
        version: configVersion,
        eo_max_depth: eoMaxDepth,
        eo_max_number: eoMaxNumber,
        eo_niss: eoNiss,
        rzp_use: rzpUse,
        ar_use: elARUse.checked, ar_max_depth: +elARMaxDepth.value, ar_max_number: +elARMaxNumber.value, ar_niss: elARNiss.value,
        special_rzp_types: specialRZPTypes,
        rzp_max_depth: rzpMaxDepth,
        rzp_step: +elRZPStep.value,
        rzp_max_number: rzpMaxNumber,
        rzp_niss: rzpNiss,
        dr_max_depth: drMaxDepth,
        dr_max_number: drMaxNumber,
        dr_niss: drNiss,
        restrict_trigger_form: restrictTriggerForm,
        htr_breaking: elHTRBreaking.checked,
        deep_level: +elDeepLevel.value,
        wide_level: +elWideLevel.value,
        show_shortest_dr_only: showShortestDROnly,
        prob_filter_use: probFilterUse,
        prob_filter_mode: probFilterMode,
        prob_filter_threshold: probFilterThreshold,
        hide_redundant_eo: hideRedundantEO,
        dr_cases: drCases,
        show_best_per_eo: showBestPerEO,
        show_best_per_eo_rzp: showBestPerEORZP,
        finish_max_depth: finishMaxDepth,
        max_htr: +elMaxHTR.value, max_ls: +elMaxLS.value, max_fin: +elMaxFin.value,
    })); } catch (e) {}

    const xdrSettings = readXDRSettings();

    let input = elInput.value;
    if (input=="") {
        return;
    }
    xdrReset(xdrSettings);
    const elEmpty = document.getElementById("empty");
    if (elEmpty) {
        elEmpty.style.display = "none";
    }

    input = input.replaceAll("‘", "'");
    input = input.replaceAll("’", "'");
    input = input.toUpperCase();

    // Parse.
    const scramble = [];
    {
        const normal = [];
        const inverse = [];
    
        let inComment = false;
        let brace = 0;

        for (let p=0; p<input.length; p++) {
            if (inComment) {
                if (input[p]=="\n") {
                    inComment = false;
                }
                continue;
            }

            if (input[p]=="F" ||
                input[p]=="B" ||
                input[p]=="R" ||
                input[p]=="L" ||
                input[p]=="U" ||
                input[p]=="D" ) {
                m = input[p];
                if (p+1<input.length &&
                    (input[p+1]=="'" || input[p+1]=="2")) {
                    m += input[p+1];
                    p += 1;
                }
                if (brace==0) {
                    normal.push(m);
                } else {
                    inverse.push(m);
                }
            } else if (input[p]=="(") {
                brace++;
            } else if (input[p]==")") {
                if (brace>0) {
                    brace--;
                }
            } else if (input[p]=="/") {
                inComment = true;
            }
        }

        for (let m of reverse(inverse)) {
            scramble.push(m);
        }
        for (let m of normal) {
            scramble.push(m);
        }
    }

    elParse.style.display = "block";
    elScramble.textContent = scramble.join(" ");

    // Visualize.
    {
        const cube = new Cube();
        cube.move(scramble);

        elVisualize.style.display = "block";
        const ctx = elCanvas.getContext("2d");
        ctx.reset();

        const dpr = window.devicePixelRatio;
        const rect = elCanvas.getBoundingClientRect();

        elCanvas.width = rect.width * dpr;
        elCanvas.height = rect.height * dpr;

        elCanvas.style.width = `${rect.width}px`;
        elCanvas.style.height = `${rect.height}px`;

        // 25.5/11:1
        ctx.clearRect(0, 0, elCanvas.width, elCanvas.height);
        ctx.scale(elCanvas.height, elCanvas.height);
        ctx.lineWidth = 0.002;

        const faceToColor = {
            "F": "#00FF00",
            "B": "#0000FF",
            "R": "#FF0000",
            "L": "#FF8000",
            "U": "#FFFFFF",
            "D": "#FFFF00",
        };

        for (let f=0; f<6; f++)
        {
            let ox, oy;
            switch (f) {
                case 0:
                    ox = 1+4.5/11;
                    oy = 0.5/11;
                    break;
                case 1:
                    ox = 1+1.0/11;
                    oy = 4.0/11;
                    break;
                case 2:
                    ox = 1+4.5/11;
                    oy = 4.0/11;
                    break;
                case 3:
                    ox = 1+8.0/11;
                    oy = 4.0/11;
                    break;
                case 4:
                    ox = 1+11.5/11;
                    oy = 4.0/11;
                    break;
                case 5:
                    ox = 1+4.5/11;
                    oy = 7.5/11;
                    break;
            }

            for (let y=0; y<3; y++) {
                for (let x=0; x<3; x++) {
                    ctx.fillStyle = faceToColor[cube.F[f*9+y*3+x]];
                    ctx.fillRect(ox+x/11, oy+y/11, 1/11, 1/11);

                    ctx.strokeStyle = "#202020";
                    ctx.strokeRect(ox+x/11, oy+y/11, 1/11, 1/11);
                }
            }
        }

        // x: R
        // y: U
        // z: F
        const trans = (x, y, z) => {
            const th1 = -Math.PI/6;
            const x2 = x*Math.cos(th1)+z*Math.sin(th1);
            const y2 = y;
            const z2 = -x*Math.sin(th1)+z*Math.cos(th1);

            const th2 = -Math.PI/6;
            const x3 = x2;
            const y3 = y2*Math.cos(th2)+z2*Math.sin(th2);
            const z3 = -y2*Math.sin(th2)+z2*Math.cos(th2);

            const x4 = x3*(1+z3/8);
            const y4 = y3*(1+z3/8);

            const x5 = x4/4+0.5;
            const y5 = -y4/4+0.5;

            return [x5, y5];
        };

        // F
        for (let y=0; y<3; y++) {
            for (let x=0; x<3; x++) {
                ctx.beginPath();
                ctx.moveTo(...trans(-1+x*2/3, 1-y*2/3, 1));
                ctx.lineTo(...trans(-1+x*2/3+2/3, 1-y*2/3, 1));
                ctx.lineTo(...trans(-1+x*2/3+2/3, 1-y*2/3-2/3, 1));
                ctx.lineTo(...trans(-1+x*2/3, 1-y*2/3-2/3, 1));
                ctx.closePath();

                ctx.fillStyle = faceToColor[cube.F[18+y*3+x]];
                ctx.fill();
                ctx.stroke();
            }
        }

        // R
        for (let y=0; y<3; y++) {
            for (let x=0; x<3; x++) {
                ctx.beginPath();
                ctx.moveTo(...trans(1, 1-y*2/3, 1-x*2/3));
                ctx.lineTo(...trans(1, 1-y*2/3, 1-x*2/3-2/3));
                ctx.lineTo(...trans(1, 1-y*2/3-2/3, 1-x*2/3-2/3));
                ctx.lineTo(...trans(1, 1-y*2/3-2/3, 1-x*2/3));
                ctx.closePath();

                ctx.fillStyle = faceToColor[cube.F[27+y*3+x]];
                ctx.fill();
                ctx.stroke();
            }
        }

        // U
        for (let y=0; y<3; y++) {
            for (let x=0; x<3; x++) {
                ctx.beginPath();
                ctx.moveTo(...trans(-1+x*2/3, 1, -1+y*2/3));
                ctx.lineTo(...trans(-1+x*2/3+2/3, 1, -1+y*2/3));
                ctx.lineTo(...trans(-1+x*2/3+2/3, 1, -1+y*2/3+2/3));
                ctx.lineTo(...trans(-1+x*2/3, 1, -1+y*2/3+2/3));
                ctx.closePath();

                ctx.fillStyle = faceToColor[cube.F[y*3+x]];
                ctx.fill();
                ctx.stroke();
            }
        }
    }

    elStart.style.display = "none";
    elStop.style.display = "block";
    elProgress.style.display = "block";

    elEODepth.style.display = "none";
    elEONumber.style.display = "none";
    elEONumberDepths.textContent = "";
    elRZPDepth.style.display = "none";
    elRZPNumber.style.display = "none";
    elDRDepth.style.display = "none";
    elDRNumber.style.display = "none";
    elSolution.style.display = "none";
    elSolutionPre.style.display = "none";
    elBestPerEO.style.display = "none";
    while (elBestPerEOList.firstChild) elBestPerEOList.removeChild(elBestPerEOList.lastChild);
    elBestPerEORZP.style.display = "none";
    while (elBestPerEORZPList.firstChild) elBestPerEORZPList.removeChild(elBestPerEORZPList.lastChild);

    let eoNumber = 0;
    let eoNumberByDepth = new Map();
    let eoHiddenNumber = 0;
    const eoListLiById = new Map();
    let eoMinMovesNormal = new Map();
    let eoMinMovesInverse = new Map();
    let eoMinMovesNiss = new Map();
    while (elEOListContent.firstChild) elEOListContent.removeChild(elEOListContent.lastChild);
    while (elRZPListContent.firstChild) elRZPListContent.removeChild(elRZPListContent.lastChild);
    elEOListDetails.removeAttribute("open");
    elRZPListDetails.removeAttribute("open");
    elEOHiddenNum.textContent = "";
    elRZPHiddenNum.textContent = "";
    let rzpNumber = 0;
    let rzpHiddenNumber = 0;
    let drNumber = 0;
    let drUniqueNumber = 0;
    let drNumberSubsets = new Map();
    let drGroups = new Map();
    let drMinMovesByParent = new Map();
    let drIdToEntry = new Map();
    let drFinishTotal = new Map();
    let best = 9999;
    tabSearchStart(xdrSettings.use);
    let specialRZPElements = new Map();
    let bestByEORZP = new Map();
    let bestByEORZPLis = new Map();
    let bestByEO = new Map();
    let bestByEOLis = new Map();

    while (elDRs.firstChild) {
        elDRs.removeChild(elDRs.lastChild);
    }
    resetEOSearch();
    elDRsTitle.style.display = "block";
    elDRs.style.display = "block";
    edhResetFilters();
    resultsReset(scramble.join(" "));

    let hiddenContainer = document.getElementById("eo_hidden_container");
    if (!hiddenContainer) {
        hiddenContainer = document.createElement("div");
        hiddenContainer.id = "eo_hidden_container";
        hiddenContainer.style.display = "none";
        document.body.appendChild(hiddenContainer);
    }
    while (hiddenContainer.firstChild) {
        hiddenContainer.removeChild(hiddenContainer.lastChild);
    }

    if (!worker || workerBusy) {
        startWorker();
    }
    workerBusy = true;

    const rankNotes = [];      // 一覧の下に出す、探索の結果のメモ
    const handleMessage = data => {
        function movesString(x) {
            let s = "";
            if (x.inverse && x.inverse.length>0) {
                s += "("+x.inverse.join(" ")+")";
            }
            if (x.normal && x.normal.length>0) {
                if (s!="") {
                    s += " ";
                }
                s += x.normal.join(" ");
            }
            return s;
        }

        // フィルタで隠していたEOの行を表示する(Hide redundant EO で隠したEOは対象外)。
        function showEOItem(eoUl) {
            const li = eoUl.parentElement;
            if (li && li.tagName=="LI") {
                li.style.display = "";
            }
        }

        function ecSwap(s) {
            const m = s.match(/^(\d+e)(\d+c)$/);
            return m ? m[2] + m[1] : s;
        }

        function isSpecialRZP(rzp) {
            return !rzp.ar && SPECIAL_RZP_DRM_CLASSES.has(rzp.DRm);
        }

        function eoInfoString(eo) {
            infos = [eo.axis];
            if (eo.DRmUD) {
                infos.push(`DR-${ecSwap(eo.DRmUD)} (U/D)`);
            }
            if (eo.DRmFB) {
                infos.push(`DR-${ecSwap(eo.DRmFB)} (F/B)`);
            }
            if (eo.DRmRL) {
                infos.push(`DR-${ecSwap(eo.DRmRL)} (R/L)`);
            }
            return infos.join(", ");
        }

        // コピー用テキスト(確率は [7-moves: ≥50%] 形式。手数は設定の手数)。
        function rzpInfoString(rzp) {
            const prob = side => rzp.prob ? probText(rzp.prob, side) : "";
            const infos = [
                rzp.axis,
                `DR-${ecSwap(rzp.DRm)}`,
                `AR-${ecSwap(rzp.ARmNormal)} (normal) ${rzp.ARPairNormal}-pair${prob("normal")}`,
                `AR-${ecSwap(rzp.ARmInverse)} (inverse) ${rzp.ARPairInverse}-pair${prob("inverse")}`,
            ];
            return infos.join(", ");
        }

        // 画面表示用の各段。ツリー・Best solution・Best per EO で共通。
        function countText(n, diff, total) {
            return `${n}${diff!=0?diff:""}/${total}`;
        }
        function eoNodeHtml(eo) {
            const items = [eo.axis];
            if (eo.DRmUD) items.push(`DR-${ecSwap(eo.DRmUD)} (U/D)`);
            if (eo.DRmFB) items.push(`DR-${ecSwap(eo.DRmFB)} (F/B)`);
            if (eo.DRmRL) items.push(`DR-${ecSwap(eo.DRmRL)} (R/L)`);
            const n = eo.normal.length+eo.inverse.length;
            const prog = eo.badEdgeProgression && eo.badEdgeProgression.length>0
                ? `<div class="node-prog">${badEdgeProgressionHtml(eo.badEdgeProgression)}</div>` : "";
            return nodeHtml({moves: movesString(eo), kind: "EO", count: countText(n, eo.moves-n, eo.moves), metas: [items], extra: prog});
        }
        function rzpNodeHtml(rzp) {
            if (rzp.ar) {
                // AR: DR 軸の quarter turn を使わずに DR にできる状態
                const n = rzp.normal.length+rzp.inverse.length;
                const a = rzp.arAxis;
                return nodeHtml({moves: movesString(rzp), kind: "AR", count: countText(n, rzp.moves-n, rzp.moves+rzp.eo.moves),
                    tags: [`<span class="tag is-light" title="AR から DR までの最短手数(${a} の quarter turn と half turn だけ)">AR → DR ${rzp.arDist}</span>`],
                    metas: [[rzp.axis, `QT on ${a}`, `DR-${ecSwap(rzp.DRm)}`, `${rzp.arSide}`]]});
            }
            const tags = [];
            if (isSpecialRZP(rzp)) {
                tags.push(`<span class="tag is-warning is-light">Special RZP: ${ecSwap(rzp.DRm)}</span>`);
            }
            if (probFilterUse && rzp.probFilterSides && rzp.prob) {
                tags.push(`<span class="tag is-info is-light" title="${probModeLabel(rzp.prob)} ≥${probFilterThreshold}%">filter ≥${probFilterThreshold}%: ${rzp.probFilterSides.join(", ")}</span>`);
            }
            const sides = ["normal", "inverse"].map(side => {
                const arm = side=="normal" ? rzp.ARmNormal : rzp.ARmInverse;
                const pair = side=="normal" ? rzp.ARPairNormal : rzp.ARPairInverse;
                // ARM は 0e0c でも、DRM の bad corner が奇数なら AR にはなっていない
                const fake = arm=="0e0c" && +rzp.DRm.split("e")[1].slice(0, -1)%2==1;
                const items = [`AR-${ecSwap(arm)}${fake ? ` <b class="ar-fake" title="ARM は 0 でも bad corner の数が奇数なので、本当の AR ではない">fake AR</b>` : ""}`, `${pair}-pair${armPairsOK(rzp.DRm, arm, pair) ? ` <b class="ap-ok" title="ARM+Pairs の基準で、この側から DR を探す価値がある RZP">◎</b>` : ""}`];
                if (rzp.prob) {
                    items.push(probBadgeHtml(rzp.prob, side));
                }
                return {name: side, items};
            });
            const n = rzp.normal.length+rzp.inverse.length;
            return nodeHtml({moves: movesString(rzp), kind: "RZP", count: countText(n, rzp.moves-n, rzp.moves+rzp.eo.moves),
                tags, metas: [[rzp.axis, `DR-${ecSwap(rzp.DRm)}`]], sides});
        }
        function drNodeHtml(dr) {
            const n = dr.normal.length+dr.inverse.length;
            const q = drQuality(dr);
            const tags = q=="good" ? [`<span class="tag is-success is-light" title="12手以下で、HTR が短くなりやすい subset。すぐに浅く探す価値がある DR">良 subset</span>`]
                : q=="bad" ? [`<span class="tag is-light q-bad" title="HTR までに手数がかかりやすい subset(0c3, 0c4, 4a4, 4b4, 4b5, 2c5)">重い subset</span>`] : [];
            return nodeHtml({tags, moves: movesString(dr), kind: "DR", count: countText(n, dr.moves-n, dr.moves+dr.rzp.moves+dr.rzp.eo.moves),
                metas: [[dr.axis, `${dr.htrSubset[2]}QT`, `HTR-${ecSwap(dr.HTRm)}`, dr.hyperParity, dr.htrSubset]]});
        }
        function finishNodeHtml(finish, dr, total) {
            const qt = qtInfo(dr, finish);
            const tag = qt.isOptimal
                ? `<span class="tag is-success is-light" title="qt: ${qt.actualQT}/${qt.minQT}">op. qt</span>`
                : `<span class="tag is-warning is-light" title="qt: ${qt.actualQT}/${qt.minQT}">ex. qt</span>`;
            const n = finish.normal.length;
            return nodeHtml({moves: movesString(finish), kind: "finish", count: countText(n, finish.moves-n, total), tags: [tag]});
        }
        // finish を「HTR」と「LS→finish」に分ける(ワーカーの finish.stages を使う)。
        //  HTR が inverse のときは括弧つきで、元の手の逆を逆順に書く。
        // finalTotal: 解全体の手数(打ち消し整理後)。最後の段の合計をこれに合わせる。
        function finishSegments(finish, dr, finalTotal = null) {
            const st = finish.stages;
            const n = finish.normal.length;
            let total = dr.moves+dr.rzp.moves+dr.rzp.eo.moves;
            const parts = [
                {kind: "HTR", moves: st.htr.moves, slice: st.htr.slice, idx: st.htr.idx, inverse: st.mode=="inverse"},
                {kind: "LS→finish", moves: st.ls.moves, slice: st.ls.slice, idx: st.ls.idx, inverse: false},
            ];
            for (const p of parts) {
                p.diff = 0;
                if (st.cancelFirst && p.idx.includes(0)) p.diff--;
                if (st.cancelLast && p.idx.includes(n-1)) p.diff--;
                total += p.moves.length+p.diff;
                p.total = total;
            }
            if (finalTotal!==null && finalTotal!=total) {
                const last = parts[parts.length-1];
                last.diff += finalTotal-total;
                last.total = finalTotal;
            }
            return parts;
        }
        // スライスインサートの組(例: R' L')をまとめて取り出す。
        function slicePairsOf(p) {
            const pairs = [];
            for (let i=0; i<p.moves.length; i++) {
                if (p.slice[i] && i+1<p.moves.length && p.slice[i+1]) {
                    pairs.push(p.moves[i]+" "+p.moves[i+1]);
                    i++;
                }
            }
            return pairs;
        }
        function segMovesHtml(p) {
            let h = "";
            for (let i=0; i<p.moves.length; i++) {
                if (i>0) h += " ";
                if (p.slice[i] && i+1<p.moves.length && p.slice[i+1]) {
                    h += `<span class="slice-ins" title="スライスインサート扱い">${p.moves[i]} ${p.moves[i+1]}</span>`;
                    i++;
                } else {
                    h += p.moves[i];
                }
            }
            return p.inverse && h!="" ? `(${h})` : h;
        }
        function segMovesText(p) {
            const m = p.moves.join(" ");
            return p.inverse && m!="" ? `(${m})` : m;
        }
        function frText(st) {
            return st.fr===null ? "?" : `${st.fr}U2`;
        }
        function pensukeText(st) {
            const p = st.pensuke;
            return `${p.a.axis} ${p.a.name} + ${p.b.axis} ${p.b.name} = ${p.slices} slice${p.slices==1?"":"s"}`;
        }
        // HTR完成時の情報(FR / ぺんすけ法)。LS→finish の段に付ける。
        function htrStateItems(dr, st) {
            return [
                `<span title="HTR完成時に FR(${dr.axis}) まで必要な ${dr.axis} 軸の半回転の数">FR (${dr.axis}): <b>${frText(st)}</b></span>`,
                `<span title="ぺんすけ法: 軸ごとの1x3群の状態(数字 = 必要なスライス数)">Pensuke: <b>${st.pensuke.a.axis} ${st.pensuke.a.name}</b> + <b>${st.pensuke.b.axis} ${st.pensuke.b.name}</b></span>`,
                `${st.pensuke.slices} slice${st.pensuke.slices==1?"":"s"}`,
            ];
        }
        function htrChainHtml(st) {
            let h = "";
            st.htrSteps.forEach((x, i) => {
                if (i>0) {
                    h += x.slice
                        ? `<span class="arrow"><span class="slice-ins" title="スライスインサート扱い">${x.move}</span> →</span>`
                        : `<span class="arrow">${x.move} →</span>`;
                }
                h += `<span class="tag subset">${x.subset}</span>`;
            });
            h += `<span class="arrow">→</span><span class="tag is-success is-light">HTR</span>`;
            return `<div class="node-prog">${h}</div>`;
        }
        function sliceTag(pairs) {
            return pairs.length>0
                ? `<span class="tag is-light slice-tag" title="DR軸の向かい合う2面を続けて回す組。スライスインサートで現れる形なので、HTRの手には数えません">slice insertion: ${pairs.join(", ")}</span>`
                : "";
        }
        // スケルトン: インサートの位置で区切り、区切りごとに打ち消しを整理して記号(*, %)を入れる
        function skeletonParts(x) {
            const cuts = (x.insert || []).map(i => i.pos);
            const parts = [];
            let prev = 0;
            for (const c of [...cuts, x.skeleton.length]) {
                parts.push(simplifyMovesJS(x.skeleton.slice(prev, c)));
                prev = c;
            }
            return parts;
        }
        function skeletonText(x, asHtml) {
            const parts = skeletonParts(x);
            const marks = (x.insert || []).map(i => asHtml ? `<span class="ins-mark" title="${i.mark} = ${i.move}">${i.mark}</span>` : i.mark);
            let out = [];
            parts.forEach((p, i) => {
                if (p.length>0) out.push(p.join(" "));
                if (i<marks.length) out.push(marks[i]);
            });
            return out.join(" ");
        }
        function skeletonLength(x) {
            return skeletonParts(x).reduce((a, p) => a+p.length, 0);
        }
        // 同じ記号(同じスライス)は1つにまとめる
        function uniqueInserts(x) {
            const seen = new Set();
            return x.insert.filter(i => !seen.has(i.mark) && seen.add(i.mark));
        }
        function insertText(x) {
            return x.insert.length==0 ? "insertion なし" : uniqueInserts(x).map(i => `${i.mark}=${i.move}`).join(", ");
        }
        // VR(Vierergruppe Reduction)の見方: quarter turn のスライス → 残りの形 → half turn のスライス
        function vrParts(x) {
            const v = x.vr;
            if (!v || v.ht.length==0) return null;
            const list = a => uniqueInserts({insert: a}).map(i => `${i.mark}=${i.move}`).join(" ");
            const st = v.state.type=="t" && v.qt.length>0 ? "エッジはそろい、half turn のスライスで手数を調整" : `${v.slice}層 ${sliceStateText(v.slice, v.state)}`;
            return {qt: list(v.qt), st, ht: list(v.ht)};
        }
        function vrHtml(x) {
            const v = vrParts(x);
            return v ? `<p class="vr-line" title="quarter turn のスライスだけを先に入れて、half turn のスライスだけでそろう形にする見方"><b>VR</b> ${v.qt ? `${v.qt} → ` : ""}残り: ${v.st} → ${v.ht}</p>` : "";
        }
        // HTR → LS → finish(スケルトン + スライスインサート)
        function lsFinishHtml(dr, st, htrTotal) {
            const x = st.lsx;
            const skLen = skeletonLength(x);
            // 打ち消し(HTR の最後と LS の最初など)の分を LS の手数に反映
            let h = nodeHtml({moves: x.lsMoves.join(" "), kind: "LS", count: countText(x.lsMoves.length, skLen-(htrTotal+x.lsMoves.length), skLen),
                metas: [htrStateItems(dr, st)]});
            if (!x.insert) {
                h += nodeHtml({moves: "", kind: "finish", count: "",
                    extra: `<div class="skeleton"><span class="sk-label">Skeleton (${skLen})</span>${skeletonText(x, true)}</div>
                            <p class="sub">スライスインサート 2か所以内では揃いませんでした。</p>`});
                return h;
            }
            const sol = x.solution;
            h += nodeHtml({moves: x.insert.length ? uniqueInserts(x).map(i => `<span class="ins-mark">${i.mark}</span>=${i.move}`).join(" ") : "",
                kind: "finish", count: countText(sol.length-skLen, 0, sol.length),
                tags: [x.insert.length ? `<span class="tag is-light" title="スケルトンにスライスを入れて揃える">slice insertion</span>`
                    : `<span class="tag is-light" title="LS の時点で揃っている">insertion なし</span>`],
                extra: `<div class="skeleton"><span class="sk-label">Skeleton (${skLen})</span>${skeletonText(x, true)}</div>${vrHtml(x)}
                        <div class="skeleton"><span class="sk-label">Solution (${sol.length})</span>${sol.join(" ")}</div>`});
            return h;
        }
        // HTR breaking: DR の手で HTR → quarter turn も使って解く
        function breakingCounts(st, dr) {
            const b = st.breaking;
            const pre = dr.moves+dr.rzp.moves+dr.rzp.eo.moves;
            const htrTotal = pre+b.htrMoves.length;
            return {htrTotal, n: b.moves.length, diff: b.solution.length-htrTotal-b.moves.length, total: b.solution.length};
        }
        function breakingStagesHtml(finish, dr) {
            const st = finish.stages, b = st.breaking;
            const k = breakingCounts(st, dr);
            const halfOnly = st.lsx && st.lsx.solution ? st.lsx.solution.length : null;
            let h = "";
            if (b.htrMoves.length>0) {
                h += nodeHtml({moves: b.htrMoves.join(" "), kind: "HTR", count: countText(b.htrMoves.length, 0, k.htrTotal)});
            }
            h += nodeHtml({moves: b.moves.join(" "), kind: "HTR breaking", count: countText(k.n, k.diff, k.total),
                tags: [`<span class="tag is-danger is-light" title="quarter turn で HTR を崩して解く">HTR breaking</span>`],
                metas: halfOnly!==null ? [[`half turn だけ: ${halfOnly}手 → ${k.total}手`]] : [],
                extra: `<div class="skeleton"><span class="sk-label">Solution (${k.total})</span>${b.solution.join(" ")}</div>`});
            return `<div class="stage-group">${h}</div>`;
        }
        function breakingStagesText(finish, dr) {
            const st = finish.stages, b = st.breaking;
            const k = breakingCounts(st, dr);
            const halfOnly = st.lsx && st.lsx.solution ? st.lsx.solution.length : null;
            const lines = [];
            if (b.htrMoves.length>0) lines.push(`${b.htrMoves.join(" ")} // HTR (${countText(b.htrMoves.length, 0, k.htrTotal)})`);
            lines.push(`${b.moves.join(" ")} // HTR breaking${halfOnly!==null ? ` [half turn only: ${halfOnly}]` : ""} (${countText(k.n, k.diff, k.total)})`);
            lines.push(`Solution: ${b.solution.join(" ")} (${k.total})`);
            return lines.join("\n");
        }
        // インサート探索: HTR → LS(1つのスライスだけ残す)または Skeleton → 解全体へのスライスインサート
        function deepCounts(st, dr) {
            const d = st.deep;
            const pre = dr.moves+dr.rzp.moves+dr.rzp.eo.moves;
            const htrTotal = d.htrMoves.length>0 ? d.htrTotal : pre;
            const sk = skeletonLength(d);
            return {
                pre, htrTotal, sk, total: d.solution.length,
                htr: countText(d.htrMoves.length, htrTotal-pre-d.htrMoves.length, htrTotal),
                ds: countText(d.dsMoves.length, sk-htrTotal-d.dsMoves.length, sk),
                fin: countText(d.solution.length-sk, 0, d.solution.length),
                kind: !d.solved && d.slices.length==1 ? "LS" : "Skeleton",
                before: st.breaking ? st.breaking.solution.length : st.lsx && st.lsx.solution ? st.lsx.solution.length : null,
            };
        }
        function deepStagesHtml(finish, dr) {
            const st = finish.stages, d = st.deep, k = deepCounts(st, dr);
            let h = "";
            if (d.htrMoves.length>0) h += nodeHtml({moves: d.htrMoves.join(" "), kind: "HTR", count: k.htr});
            const left = d.slices.join(" + "), name = insertName(d.insert), axes = insertAxes(d.insert).join(" + ");
            const metas = [[d.solved ? "スライスを入れなくても揃う手順" : d.slices.length>1 ? `残り: <b>${left}</b> の2つのスライスだけ` : `残り: <b>${left}</b> スライスだけ`]];
            if (d.htrMoves.length==0) metas[0].push("DR の時点で HTR");
            h += nodeHtml({moves: d.dsMoves.join(" "), kind: k.kind, count: k.ds, metas});
            h += nodeHtml({moves: d.insert.length ? uniqueInserts(d).map(i => `<span class="ins-mark">${i.mark}</span>=${i.move}`).join(" ") : "",
                kind: "finish", count: k.fin,
                tags: [name=="Double Slice" ? `<span class="tag is-info is-light" title="2つの軸のスライスを入れる">Double Slice (${axes})</span>`
                        : name ? `<span class="tag is-light" title="1つの軸のスライスを入れる">slice insertion (${axes})</span>` : `<span class="tag is-light">インサートなし</span>`,
                    ...(k.before!==null && k.before>k.total ? [`<span class="tag is-success is-light" title="インサート探索なしの解との差">${k.before} → ${k.total}手</span>`] : [])],
                extra: `<div class="skeleton"><span class="sk-label">Skeleton (${k.sk})</span>${skeletonText(d, true)}</div>${vrHtml(d)}
                        <div class="skeleton"><span class="sk-label">Solution (${k.total})</span>${d.solution.join(" ")}</div>`});
            return `<div class="stage-group">${h}</div>`;
        }
        // 解の一覧に出す: HTR までの手数と、特別な解き方の名前
        function finishHTRTotal(finish, dr, num) {
            const st = finish.stages;
            if (!st) return null;
            if (st.deep) return st.deep.htrTotal;
            return st.breaking ? breakingCounts(st, dr).htrTotal : finishSegments(finish, dr, num)[0].total;
        }
        function finishHow(finish) {
            const st = finish.stages;
            return !st ? "" : st.deep ? insertName(st.deep.insert).replace("slice ", "") : st.breaking ? "HTR breaking" : "";
        }
        function deepStagesText(finish, dr) {
            const st = finish.stages, d = st.deep, k = deepCounts(st, dr);
            const lines = [];
            if (d.htrMoves.length>0) lines.push(`${d.htrMoves.join(" ")} // HTR (${k.htr})`);
            lines.push(`${d.dsMoves.join(" ")}${d.dsMoves.length ? " " : ""}// ${k.kind}${d.slices.length ? ` [${d.slices.join(" + ")}]` : ""} (${k.ds})`);
            lines.push(`Skeleton: ${skeletonText(d, false)} (${k.sk})`);
            const name = insertName(d.insert);
            lines.push(`${insertText(d)} // finish${name ? ` [${name}: ${insertAxes(d.insert).join(" + ")}]` : ""} (${k.fin})`);
            lines.push(`Solution: ${d.solution.join(" ")} (${k.total})`);
            return lines.join("\n");
        }
        function finishStagesHtml(finish, dr, finalTotal = null) {
            const st = finish.stages;
            if (!st) {
                return finishNodeHtml(finish, dr, finish.moves+dr.moves+dr.rzp.moves+dr.rzp.eo.moves);
            }
            if (st.deep) {
                return deepStagesHtml(finish, dr);
            }
            if (st.breaking) {
                return breakingStagesHtml(finish, dr);
            }
            const qt = qtInfo(dr, finish);
            const qtTag = qt.isOptimal
                ? `<span class="tag is-success is-light" title="qt: ${qt.actualQT}/${qt.minQT}">op. qt</span>`
                : `<span class="tag is-warning is-light" title="qt: ${qt.actualQT}/${qt.minQT}">ex. qt</span>`;
            let h = "";
            for (const p of finishSegments(finish, dr, finalTotal)) {
                const count = countText(p.moves.length, p.diff, p.total);
                const tags = [];
                if (p.kind=="HTR") {
                    if (p.inverse) tags.push(`<span class="tag is-light" title="inverse で HTR を作り、normal で LS→finish">inverse</span>`);
                    tags.push(qtTag);
                }
                const st2 = sliceTag(slicePairsOf(p));
                if (st2) tags.push(st2);
                if (p.kind=="HTR") {
                    // DR の時点ですでに HTR なら(0手)HTR の段は出さない
                    if (p.moves.length>0 || p.diff!=0) {
                        h += nodeHtml({moves: segMovesHtml(p), kind: "HTR", count, tags, extra: htrChainHtml(st)});
                    }
                    if (st.lsx && st.lsx.insert) {
                        h += lsFinishHtml(dr, st, p.total);
                        break;
                    }
                } else {
                    h += nodeHtml({moves: segMovesHtml(p), kind: "LS→finish", count, tags, metas: [htrStateItems(dr, st)]});
                }
            }
            return `<div class="stage-group">${h}</div>`;
        }
        function finishStagesText(finish, dr, finalTotal = null) {
            const st = finish.stages;
            const qt = qtInfo(dr, finish);
            const qtMark = ` [${qt.isOptimal?"op.":"ex."} qt: ${qt.actualQT}/${qt.minQT}]`;
            const n0 = finish.normal.length;
            if (!st) {
                return `${finish.normal.join(" ")} // finish${qtMark} (${n0}${finish.moves-n0!=0?finish.moves-n0:""}/${finish.moves+dr.moves+dr.rzp.moves+dr.rzp.eo.moves})`;
            }
            if (st.deep) {
                return deepStagesText(finish, dr);
            }
            if (st.breaking) {
                return breakingStagesText(finish, dr);
            }
            const segs = finishSegments(finish, dr, finalTotal);
            if (st.lsx && st.lsx.insert) {
                const x = st.lsx;
                const htr = segs[0];
                const chain = st.htrSteps.map((y, i) => i==0 ? y.subset : `${y.move}${y.slice?" (slice)":""} ${y.subset}`).join(" → ");
                const hm = segMovesText(htr);
                const lines = [];
                // DR の時点ですでに HTR(スライス修正を HTR の後に回したルートなど)なら HTR の行は出さない
                if (htr.moves.length>0 || htr.diff!=0) {
                    lines.push(`${hm}${hm==""?"":" "}// HTR${htr.inverse?" (inverse)":""} (${chain} → HTR)${qtMark} (${countText(htr.moves.length, htr.diff, htr.total)})`);
                }
                const skLen = skeletonLength(x);
                lines.push(`${x.lsMoves.join(" ")}${x.lsMoves.length?" ":""}// LS [FR (${dr.axis}): ${frText(st)}, Pensuke: ${pensukeText(st)}] (${countText(x.lsMoves.length, skLen-(htr.total+x.lsMoves.length), skLen)})`);
                lines.push(`Skeleton: ${skeletonText(x, false)} (${skeletonLength(x)})`);
                if (x.insert) {
                    // インサートで増えた手数(画面の finish の段と同じ数え方)
                    lines.push(`${insertText(x)} // finish (${countText(x.solution.length-skLen, 0, x.solution.length)})`);
                    lines.push(`Solution: ${x.solution.join(" ")} (${x.solution.length})`);
                } else {
                    lines.push("(スライスインサート 2か所以内では揃わず)");
                }
                return lines.join("\n");
            }
            return segs.map(p => {
                const mv = segMovesText(p);
                const pairs = slicePairsOf(p);
                const sliceMark = pairs.length>0 ? ` [slice insertion: ${pairs.join(", ")}]` : "";
                let c;
                if (p.kind=="HTR") {
                    const chain = st.htrSteps.map((x, i) => i==0 ? x.subset : `${x.move}${x.slice?" (slice)":""} ${x.subset}`).join(" → ");
                    c = `HTR${p.inverse?" (inverse)":""} (${chain} → HTR)${qtMark}${sliceMark}`;
                } else {
                    c = `LS→finish [FR (${dr.axis}): ${frText(st)}, Pensuke: ${pensukeText(st)}]${sliceMark}`;
                }
                return `${mv}${mv==""?"":" "}// ${c} (${countText(p.moves.length, p.diff, p.total)})`;
            }).join("\n");
        }
        function solutionStepsHtml(eo, rzp, dr, finish, total) {
            return `<div class="steps">${eoNodeHtml(eo)}${rzp.skip ? "" : rzpNodeHtml(rzp)}${drNodeHtml(dr)}${finishStagesHtml(finish, dr, total)}</div>`;
        }

        function drInfoString(dr) {
            infos = [
                dr.axis,
                `${dr.htrSubset[2]}QT`,
                `HTR-${ecSwap(dr.HTRm)}`,
                dr.hyperParity,
                dr.htrSubset,
            ];
            return infos.join(", ");
        }

        if (data.type=="eo_depth") {
            elEODepth.style.display = "block";
            elEODepthNum.textContent = ""+data.depth;
        }
        if (data.type=="eo") {
            eoNumber++;
            elEONumber.style.display = "block";
            elEONumberNum.textContent = ""+eoNumber;

            const eo = data.eo;

            eoNumberByDepth.set(eo.moves, (eoNumberByDepth.get(eo.moves)||0)+1);
            elEONumberDepths.textContent = [...eoNumberByDepth.entries()]
                .sort((a, b) => a[0]-b[0])
                .map(([depth, count]) => `${depth}: ${count}`)
                .join(", ");

            const isNissEO = eo.normal.length > 0 && eo.inverse.length > 0;
            const isInverseOnly = eo.normal.length == 0;
            const isNormalOnly = !isNissEO && !isInverseOnly;

            if (isNormalOnly) {
                if (!eoMinMovesNormal.has(eo.axis) || eo.moves < eoMinMovesNormal.get(eo.axis))
                    eoMinMovesNormal.set(eo.axis, eo.moves);
            } else if (isInverseOnly) {
                if (!eoMinMovesInverse.has(eo.axis) || eo.moves < eoMinMovesInverse.get(eo.axis))
                    eoMinMovesInverse.set(eo.axis, eo.moves);
            } else {
                if (!eoMinMovesNiss.has(eo.axis) || eo.moves < eoMinMovesNiss.get(eo.axis))
                    eoMinMovesNiss.set(eo.axis, eo.moves);
            }

            let hide = false;
            // 広域探索で足された EO は最短に近い解があるものなので、隠さない
            if (hideRedundantEO && eo.moves >= 5 && !data.wide) {
                if (isNormalOnly  && eoMinMovesNormal.get(eo.axis)  <= 4) hide = true;
                if (isInverseOnly && eoMinMovesInverse.get(eo.axis) <= 4) hide = true;
                if (isNissEO      && eoMinMovesNiss.get(eo.axis)    <= 3) hide = true;
            }

            const ul = document.createElement("ul");
            ul.id = "eo_"+eo.id;
            ul.style.display = "none";

            const eoHtml = eoNodeHtml(eo);
            const place = () => {
                const eoListLi = document.createElement("li");
                eoListLi.innerHTML = eoHtml;
                eoListLi.dataset.eoId = eo.id;
                elEOListContent.appendChild(eoListLi);
                eoListLiById.set(eo.id, eoListLi);

                const li = document.createElement("li");
                li.innerHTML = eoHtml;
                if (probFilterUse) {
                    li.style.display = "none";
                }
                const key = eoSearchKeys(movesString(eo));
                li.classList.add("eo-item");
                li.dataset.eoId = eo.id;
                li.insertAdjacentHTML("beforeend", `<div class="eo-tools"></div>`);
                treeAddEO(eo, li, movesString(eo));
                li.dataset.eoKey = key.canonical;
                li.dataset.eoFlat = key.flat;
                addEOSearchOption(movesString(eo));
                elDRs.appendChild(li);
                li.appendChild(ul);
            };
            if (hide) {
                eoHiddenNumber++;
                hiddenContainer.appendChild(ul);
                // 「ツリーで見る」で開くときに、隠していた EO を出す
                ul.showEO = () => {
                    ul.showEO = null;
                    place();
                    const t = treeEO.get(eo.id);
                    t.n = ul.querySelectorAll("li.dr-item").length;
                    if (t.n>0) t.li.classList.remove("no-dr");
                    treeTools(eo.id);
                };
            } else {
                place();
            }
            statsAddEO(eo);
            if (eoHiddenNumber > 0) {
                elEOHiddenNum.textContent = ` (${eoNumber - eoHiddenNumber})`;
            }
        }
        if (data.type=="rzp_depth") {
            elRZPDepth.style.display = "block";
            elRZPDepthNum.textContent = ""+data.depth;
        }
        if (data.type=="rzp") {
            const rzp = data.rzp;

            rzpNumber++;
            elRZPNumber.style.display = "block";
            elRZPNumberNum.textContent = ""+rzpNumber;

            const html = rzpNodeHtml(rzp);

            const eoListLiForRZP = eoListLiById.get(rzp.eo.id);
            let rzpListLi = null;
            if (eoListLiForRZP) {
                rzpListLi = document.createElement("li");
                rzpListLi.innerHTML = eoListLiForRZP.innerHTML + html;
                elRZPListContent.appendChild(rzpListLi);
            } else {
                rzpHiddenNumber++;
            }
            if (rzpHiddenNumber > 0) {
                elRZPHiddenNum.textContent = ` (${rzpNumber - rzpHiddenNumber})`;
            }

            const eo = document.getElementById("eo_"+rzp.eo.id);
            eo.style.display = "block";
            showEOItem(eo);

            const li = document.createElement("li");
            li.innerHTML = html;
            // 表示切り替え(RZP / AR)の目印
            li.className = rzp.ar ? "edh-route-ar" : "edh-route-rzp";
            eo.appendChild(li);

            if (isSpecialRZP(rzp)) {
                specialRZPElements.set(rzp.id, { li, rzpListLi });
            }

            const ul = document.createElement("ul");
            ul.id = "rzp_"+rzp.id;
            ul.style.display = "none";
            li.append(ul);
        }
        if (data.type=="dr_depth") {
            elDRDepth.style.display = "block";
            elDRDepthNum.textContent = ""+data.depth;
        }
        if (data.type=="dr") {
            const dr = data.dr;
            edhCountRoute(dr.rzp.ar ? "ar" : "rzp", dr);
            treeAddDR(dr);

            drNumber++;
            elDRNumber.style.display = "block";
            elDRNumberNum.textContent = ""+drNumber;

            if (!drNumberSubsets.has(dr.htrSubset)) {
                drNumberSubsets.set(dr.htrSubset, 0);
            }
            drNumberSubsets.set(dr.htrSubset, drNumberSubsets.get(dr.htrSubset)+1);

            const subsets = [];
            for (let subset of [
                "0c0", "0c3", "0c4",
                "4a1", "4a2", "4a3", "4a4",
                "4b2", "4b3", "4b4", "4b5",
                "2c3", "2c4", "2c5",
            ]) {
                if (drNumberSubsets.has(subset)) {
                    subsets.push(`${subset}: ${drNumberSubsets.get(subset)}`);
                }
            }
            elDRNumberSubsets.textContent = subsets.join(", ");

            function createDRLi(dr) {
                const li = document.createElement("li");
                li.className = "dr-item";
                li.dataset.subset = dr.htrSubset;
                li.dataset.good = drQuality(dr)=="good" ? "1" : "0";
                li.innerHTML = drNodeHtml(dr);
                const ul = document.createElement("ul");
                ul.id = "dr_"+dr.id;
                ul.style.display = "none";
                li.appendChild(ul);
                return li;
            }

            const parentId = dr.rzp.skip ? "eo_"+dr.rzp.eo.id : "rzp_"+dr.rzp.id;
            const parent = document.getElementById(parentId);
            parent.style.display = "block";
            if (dr.rzp.skip) {
                showEOItem(parent);
            }

            if (!dr.rzp.skip && specialRZPElements.has(dr.rzp.id)) {
                const { li, rzpListLi } = specialRZPElements.get(dr.rzp.id);
                li.firstElementChild.classList.add("is-special");
                if (rzpListLi) {
                    rzpListLi.lastElementChild.classList.add("is-special");
                }
            }

            const side = dr.inverse.length > 0 ? "inverse" : "normal";
            const groupKey = dr.axis + "_" + side;
            const n = dr.normal.length + dr.inverse.length;

            if (!drGroups.has(parentId)) drGroups.set(parentId, new Map());
            const parentGroups = drGroups.get(parentId);
            if (!parentGroups.has(groupKey)) parentGroups.set(groupKey, new Map());
            const axisGroup = parentGroups.get(groupKey);

            if (!axisGroup.has(dr.htrSubset)) {
                drUniqueNumber++;
                elDRUniqueNum.textContent = ""+drUniqueNumber;
                const li = createDRLi(dr);
                parent.appendChild(li);
                axisGroup.set(dr.htrSubset, { bestLi: li, bestN: n, bestMoves: dr.moves, bestDrId: dr.id, detailsLi: null, htrSubset: dr.htrSubset, hiddenBestTotal: Infinity });
            } else {
                const entry = axisGroup.get(dr.htrSubset);
                const newLi = createDRLi(dr);

                if (!entry.detailsLi) {
                    const detailsLi = document.createElement("li");
                    detailsLi.className = "dr-popup-li";
                    const details = document.createElement("details");
                    const summary = document.createElement("summary");
                    summary.textContent = `+0 more (${dr.htrSubset})`;
                    const popupUl = document.createElement("ul");
                    details.appendChild(summary);
                    details.appendChild(popupUl);
                    detailsLi.appendChild(details);
                    entry.bestLi.insertAdjacentElement("afterend", detailsLi);
                    entry.detailsLi = detailsLi;
                }

                const popupUl = entry.detailsLi.querySelector("ul");
                const summary = entry.detailsLi.querySelector("summary");

                if (n < entry.bestN) {
                    const demotedId = entry.bestDrId;
                    drIdToEntry.set(demotedId, entry);
                    if (drFinishTotal.has(demotedId)) {
                        const t = drFinishTotal.get(demotedId);
                        if (t < entry.hiddenBestTotal) {
                            entry.hiddenBestTotal = t;
                        }
                    }
                    popupUl.insertBefore(entry.bestLi, popupUl.firstChild);
                    entry.detailsLi.parentElement.insertBefore(newLi, entry.detailsLi);
                    entry.bestN = n;
                    entry.bestMoves = dr.moves;
                    entry.bestLi = newLi;
                    entry.bestDrId = dr.id;
                } else {
                    drIdToEntry.set(dr.id, entry);
                    if (drFinishTotal.has(dr.id)) {
                        const t = drFinishTotal.get(dr.id);
                        if (t < entry.hiddenBestTotal) {
                            entry.hiddenBestTotal = t;
                        }
                    }
                    popupUl.appendChild(newLi);
                }

                const bestStr = entry.hiddenBestTotal < Infinity ? `, best: ${entry.hiddenBestTotal}` : "";
                summary.textContent = `+${popupUl.children.length} more (${dr.htrSubset}${bestStr})`;
            }

            if (!drMinMovesByParent.has(parentId) || dr.moves < drMinMovesByParent.get(parentId)) {
                drMinMovesByParent.set(parentId, dr.moves);
            }
            applyShortestDRFilter(parentId);
        }

        function applyShortestDRFilter(parentId) {
            const parentGroups = drGroups.get(parentId);
            if (!parentGroups) return;
            const min = drMinMovesByParent.get(parentId);
            const checked = elShowShortestDROnly.checked;
            for (const axisGroup of parentGroups.values()) {
                for (const entry of axisGroup.values()) {
                    entry.bestLi.style.display = (checked && entry.bestMoves > min) ? "none" : "";
                }
            }
        }

        refreshShortestDRFilter = () => {
            for (const parentId of drGroups.keys()) {
                applyShortestDRFilter(parentId);
            }
        };
        function buildCleanedMoves(eo, rzp, dr, finish) {
            const moves = [];
            function add(m) {
                if (moves.length>0) {
                    if (moves[moves.length-1][0]=="B" && m[0]=="F" ||
                        moves[moves.length-1][0]=="L" && m[0]=="R" ||
                        moves[moves.length-1][0]=="D" && m[0]=="U") {
                        const t = moves.pop();
                        moves.push(m);
                        m = t;
                    }

                    if (moves[moves.length-1][0]==m[0]) {
                        const t = moves.pop();
                        const n = ({"": 1, "2": 2, "'": 3}[t.substring(1)]+{"": 1, "2": 2, "'": 3}[m.substring(1)])%4;
                        if (n>0) {
                            moves.push(m[0]+["", "", "2", "'"][n]);
                        }
                    } else {
                        moves.push(m);
                    }
                } else {
                    moves.push(m);
                }
            }
            for (let m of eo.normal) {
                add(m);
            }
            for (let m of rzp.normal) {
                add(m);
            }
            for (let m of dr.normal) {
                add(m);
            }
            for (let m of finish.normal) {
                add(m);
            }
            for (let m of reverse(dr.inverse)) {
                add(m);
            }
            for (let m of reverse(rzp.inverse)) {
                add(m);
            }
            for (let m of reverse(eo.inverse)) {
                add(m);
            }
            return moves.join(" ");
        }

        function qtInfo(dr, finish) {
            const minQT = parseInt(dr.htrSubset.match(/\d+$/)[0], 10);
            // スライスインサートの組(例: R' L')は HTR の qt に数えない。
            const st = finish.stages;
            const sliceQT = st ? st.htr.slice.filter(Boolean).length+st.ls.slice.filter(Boolean).length : 0;
            const actualQT = finish.normal.filter(m => m[m.length-1] != "2").length-sliceQT;
            return { minQT, actualQT, isOptimal: actualQT <= minQT };
        }

        function routeTotalOf(eo, rzp, dr, finish) {
            return routeSolutionOf(finish, buildCleanedMoves(eo, rzp, dr, finish)).num;
        }
        function buildSolutionText(eo, rzp, dr, finish) {
            let solution = "";
            let movesStr = movesString(eo);
            let n = eo.normal.length+eo.inverse.length;
            solution += `${movesStr}${movesStr==""?"":" "}// EO (${eoInfoString(eo)}) (${n}/${eo.moves})\n`;

            if (!rzp.skip) {
                movesStr = movesString(rzp);
                n = rzp.normal.length+rzp.inverse.length;
                let diff = rzp.moves-n;
                const specialMark = isSpecialRZP(rzp) ? ` [Special RZP: ${ecSwap(rzp.DRm)}]` : "";
                const rzpLabel = rzp.ar ? `AR (${rzp.axis}, QT on ${rzp.arAxis}, AR → DR ${rzp.arDist})` : `RZP${specialMark} (${rzpInfoString(rzp)})`;
                solution += `${movesStr}${movesStr==""?"":" "}// ${rzpLabel} (${n}${diff!=0?""+diff:""}/${eo.moves+rzp.moves})\n`;
            }

            movesStr = movesString(dr);
            n = dr.normal.length+dr.inverse.length;
            let diff = dr.moves-n;
            solution += `${movesStr}${movesStr==""?"":" "}// DR (${drInfoString(dr)}) (${n}${diff!=0?""+diff:""}/${eo.moves+rzp.moves+dr.moves})\n`;

            solution += finishStagesText(finish, dr, routeTotalOf(eo, rzp, dr, finish));
            return solution;
        }

        if (data.type=="finish") {
            const finish = data.finish;
            const dr = finish.dr;
            const rzp = dr.rzp;
            const eo = rzp.eo;

            const route = routeSolutionOf(finish, buildCleanedMoves(eo, rzp, dr, finish));
            const num = route.num;

            drFinishTotal.set(dr.id, num);
            if (drIdToEntry.has(dr.id)) {
                const entry = drIdToEntry.get(dr.id);
                if (num < entry.hiddenBestTotal) {
                    entry.hiddenBestTotal = num;
                    const popupUl = entry.detailsLi.querySelector("ul");
                    const summary = entry.detailsLi.querySelector("summary");
                    summary.textContent = `+${popupUl.children.length} more (${entry.htrSubset}, best: ${num})`;
                }
            }

            if (num<best) {
                best = num;
                setTabBest("edh", num);
                elSolution.style.display = "";
                elSolutionMoves.textContent = route.moves;
                elSolutionMovesNum.textContent = ""+num;
                elSolutionPre.style.display = "block";
                elSolutionPre.innerHTML = solutionStepsHtml(eo, rzp, dr, finish, num);
                elSolutionPre.dataset.text = buildSolutionText(eo, rzp, dr, finish);
            }

            function updateBestByDepth(map, lis, container, list, checkbox, depthKey, depthLabel) {
                if (!map.has(depthKey) || num < map.get(depthKey)) {
                    map.set(depthKey, num);
                    container.style.display = checkbox.checked ? "block" : "none";

                    let li = lis.get(depthKey);
                    if (!li) {
                        li = document.createElement("li");
                        lis.set(depthKey, li);
                        let inserted = false;
                        for (let child of list.children) {
                            if (+child.dataset.depthKey > depthKey) {
                                list.insertBefore(li, child);
                                inserted = true;
                                break;
                            }
                        }
                        if (!inserted) {
                            list.appendChild(li);
                        }
                        li.dataset.depthKey = ""+depthKey;
                    }
                    const summaryHtml = `${depthLabel} <span class="has-text-weight-bold">${depthKey}</span>: ` +
                        `<span class="has-text-weight-bold">${route.moves}</span> ` +
                        `(<span class="has-text-weight-bold">${num}</span>)`;
                    li.innerHTML = `<p>${summaryHtml}</p>${solutionStepsHtml(eo, rzp, dr, finish, num)}`;
                }
            }

            updateBestByDepth(bestByEO, bestByEOLis, elBestPerEO, elBestPerEOList, elShowBestPerEO,
                eo.moves, "EO");
            updateBestByDepth(bestByEORZP, bestByEORZPLis, elBestPerEORZP, elBestPerEORZPList, elShowBestPerEORZP,
                eo.moves+rzp.moves, "EO+RZP");

            const html = finishStagesHtml(finish, dr, num);

            const elDR = document.getElementById("dr_"+dr.id);
            elDR.style.display = "block";

            // インサート探索で短くなった finish は、前の finish と差し替える
            const li = data.update && elDR.firstElementChild ? elDR.firstElementChild : elDR.appendChild(document.createElement("li"));
            li.innerHTML = html;

            treeSetBest(dr.rzp.eo.id, num);
            const htr = finishHTRTotal(finish, dr, num);
            const rankSteps = [`EO ${eo.moves}`, ...(rzp.skip ? [] : [`${rzp.ar ? "AR" : "RZP"} ${eo.moves+rzp.moves}`]),
                `DR ${eo.moves+rzp.moves+dr.moves}`, ...(htr===null ? [] : [`HTR ${htr}`])];
            edhRank.add({
                id: dr.id, num, sol: route.moves, ar: !!rzp.ar, steps: rankSteps, subset: dr.htrSubset, good: drQuality(dr)=="good", axis: dr.axis,
                eo: eo.moves, dr: eo.moves+rzp.moves+dr.moves, htr, how: finishHow(finish),
                html: () => solutionStepsHtml(eo, rzp, dr, finish, num),
                text: () => buildSolutionText(eo, rzp, dr, finish),
            });
        }
        if (data.type=="finish_fail") {
            const finish = data.finish;
            const dr = data.dr;

            const elDR = document.getElementById("dr_"+dr.id);
            elDR.style.display = "block";

            const li = document.createElement("li");
            li.textContent = finish;
            elDR.appendChild(li);
        }
        if (data.type=="eo_equiv") treeSetEquiv(data.equiv);
        const addNote = t => { rankNotes.push(t); edhRank.status(rankNotes.join(" / ")); };
        const working = t => edhRank.status([...rankNotes, t].join(" / "));
        if (data.type=="wide_start") working("件数の上限の外も探索中…");
        if (data.type=="wide_end") {
            addNote(`広域探索: DR ${data.checked.toLocaleString()}件を確認${data.shown>0 ? `、${data.shown}件を追加` : ""}${data.timedOut ? "(時間切れ)" : ""}`);
        }
        if (data.type=="deep_start") working("インサート探索中…(短くなったものから差し替えます)");
        if (data.type=="deep_end") addNote(data.improved>0 ? `インサート探索: ${data.improved}件が短縮` : "インサート探索: 短縮なし");
        if (data.type=="beyond_start") working("設定より深い所を裏で探索中…");
        if (data.type=="beyond_end") {
            const d = data.need;
            // 設定を超えるルートは出さず、広げれば見つかることだけを知らせる
            const up = d ? [["EO", d.eo, +elEOMaxDepth.value], ...(elRZPUse.checked ? [["EO+RZP", d.rzp, +elRZPMaxDepth.value], ["RZP の段", d.step, +elRZPStep.value]] : []), ["DR", d.dr, +elDRMaxDepth.value]]
                .filter(([, n, max]) => n>max).map(([k, n]) => `${k} ${n}手`) : [];
            const hint = d ? `最大手数を ${up.join("・")} に広げると ${data.best}手の解があります` : "";
            // 解が1つもないときは一覧が出ないので、別の枠で知らせる
            if (!Number.isFinite(data.now)) {
                const none = document.getElementById("edh_none");
                none.textContent = "いまの設定では、finish までの解が見つかりませんでした。"+(hint ? hint+"。" : "");
                none.style.display = "";
            }
            if (d) addNote(hint);
            else edhRank.status(rankNotes.join(" / "));
        }
        if (data.type=="xdr_start") {
            xdrOnStart();
        }
        if (data.type=="xdr_seo") {
            xdrAddSeo(data, {ecSwap, nodeHtml, countText});
        }
        if (data.type=="xdr_partial") {
            xdrAddPartial(data, {ecSwap, nodeHtml, countText});
        }
        if (data.type=="xdr") {
            xdrAdd(data, {ecSwap, nodeHtml, countText, finishStagesHtml, finishStagesText, buildCleanedMoves, finishHTRTotal, finishHow});
        }
        if (data.type=="xdr_end") {
            xdrOnEnd(data);
        }
        if (data.type=="end") {
            // 2つのワーカーの両方が終わったら完了
            pendingEnds--;
            if (pendingEnds>0) return;
            tabSearchEnd();
            resultsEnd();
            addHistory(elInput.value);
            Opt.idle(true);
            workerBusy = false;
            elStart.style.display = "block";
            elStop.style.display = "none";
            elProgress.style.display = "none";
        }
    };

    // ワーカーは結果をまとめて(batch)送ってくる。
    const onWorkerMessage = e => {
        if (e.data.type=="batch") {
            for (const d of e.data.items) {
                handleMessage(d);
            }
        } else {
            handleMessage(e.data);
        }
    };
    worker.onmessage = onWorkerMessage;
    workerX.onmessage = onWorkerMessage;

    PLAYER_SCRAMBLE = scramble.slice();
    Opt.scramble(scramble);
    const message = {
        scramble: scramble,
        EOMaxDepth: eoMaxDepth,
        EOMaxNumber: toLimit(eoMaxNumber),
        EONiss: eoNiss,
        RZPUse: rzpUse,
        SpecialRZPTypes: specialRZPTypes,
        RZPMaxDepth: rzpMaxDepth,
        RZPStepMax: +elRZPStep.value,
        RZPMaxNumber: toLimit(rzpMaxNumber),
        RZPNiss: rzpNiss,
        ARUse: elARUse.checked,
        ARMaxDepth: +elARMaxDepth.value,
        ARMaxNumber: toLimit(+elARMaxNumber.value),
        ARNiss: elARNiss.value,
        DRMaxDepth: drMaxDepth,
        DRMaxNumber: toLimit(drMaxNumber),
        DRNiss: drNiss,
        DRCases: drCases,
        RestrictTriggerForm: restrictTriggerForm,
        ProbSetting: {
            moves: probFilterMode.split("_")[0],
            mode: probFilterMode.split("_")[1],
        },
        ProbFilter: probFilterUse ? {
            mode: probFilterMode.split("_")[1],
            moves: probFilterMode.split("_")[0],
            threshold: ""+probFilterThreshold,
        } : null,
        finishMaxDepth: finishMaxDepth,
        MoveFilter: {htr: +elMaxHTR.value, ls: +elMaxLS.value, fin: +elMaxFin.value},
        HTRBreaking: elHTRBreaking.checked,
        DeepBudget: +elDeepLevel.value,
        WideLevel: +elWideLevel.value,
        XDR: xdrSettings,
    };
    // EDH のワーカーには non-EDH を探させない。non-EDH は別のワーカーで同時に。
    pendingEnds = xdrSettings.use ? 2 : 1;
    worker.postMessage({...message, XDR: {...xdrSettings, use: false}});
    if (xdrSettings.use) workerX.postMessage({...message, OnlyXDR: true});
}

for (let e of [
    elEOMaxDepth,
    elEOMaxNumber,
    elEONiss,
    elRZPUse,
    ...Object.values(elSpecialRZP),
    elRZPMaxDepth, elRZPStep,
    elRZPMaxNumber,
    elRZPNiss,
    elARUse, elARMaxDepth, elARMaxNumber, elARNiss,
    elDRMaxDepth,
    elDRMaxNumber,
    elDRNiss,
    elRestrictTriggerForm,
    elProbFilterUse,
    elProbFilterMode,
    elProbFilterThreshold,
    elHideRedundantEO,
    ...Object.values(elDRCase),
    elFinishMaxDepth,
    elMaxHTR, elMaxLS, elMaxFin,
    elHTRBreaking, elDeepLevel, elWideLevel,
    elInput,
]) {
    e.addEventListener("input", search);
}

elRZPUse.addEventListener("input", () => {
    elRZP.style.display = elRZPUse.checked?"":"none";
});
elARUse.addEventListener("input", () => {
    elAR.style.display = elARUse.checked?"":"none";
});

elShowShortestDROnly.addEventListener("input", () => {
    refreshShortestDRFilter();
});

elShowBestPerEO.addEventListener("input", () => {
    elBestPerEO.style.display = (elShowBestPerEO.checked && elBestPerEOList.children.length>0) ? "block" : "none";
});

elShowBestPerEORZP.addEventListener("input", () => {
    elBestPerEORZP.style.display = (elShowBestPerEORZP.checked && elBestPerEORZPList.children.length>0) ? "block" : "none";
});

elReset.addEventListener("click", () => {
    elEOMaxDepth.value = "5";
    elEOMaxNumber.value = "256";
    elEONiss.value = "always";
    elRZPUse.checked = true;
    for (const t of SPECIAL_RZP_TYPES) {
        elSpecialRZP[t.id].checked = ["6e4c", "8e7c", "8e8c"].includes(t.id);
    }
    elRZP.style.display = "";
    elRZPMaxDepth.value = "5";
    elRZPStep.value = "99";
    elRZPMaxNumber.value = "256";
    elRZPNiss.value = "before";
    elARUse.checked = true;
    elAR.style.display = "";
    elARMaxDepth.value = "5";
    elARMaxNumber.value = "64";
    elARNiss.value = "before";
    elDRMaxDepth.value = "11";
    elDRMaxNumber.value = "256";
    elDRNiss.value = "before";
    elRestrictTriggerForm.checked = true;
    elHTRBreaking.checked = false;
    elDeepLevel.value = "10000";
    elWideLevel.value = "1";
    elShowShortestDROnly.checked = false;
    elProbFilterUse.checked = false;
    elProbFilterMode.value = "7_pair";
    elProbFilterThreshold.value = "50";
    elHideRedundantEO.checked = true;
    for (const c of DR_CASES) {
        elDRCase[c].checked = true;
    }
    elShowBestPerEO.checked = false;
    elShowBestPerEORZP.checked = false;
    elFinishMaxDepth.value = "16";
    elMaxHTR.value = elMaxLS.value = elMaxFin.value = "0";
    resetXDRSettings();

    search();
});

elRandom.addEventListener("click", () => {
    // TODO: ランダム状態にしたい。
    const scramble = ["R'", "U'", "F"];

    function rand(n) {
        let r = Math.random()*n|0;
        if (r<0 || n<=r) {
            r = 0;
        }
        return r;
    }

    for (let i=0; i<24; i++) {
        while (true) {
            const m = ["F", "B", "R", "L", "U", "D"][rand(6)]+["", "2", "'"][rand(3)];
            last = scramble[scramble.length-1];
            if (m[0]==last[0] ||
                m[0]=="F" && last[0]=="B" ||
                m[0]=="R" && last[0]=="L" ||
                m[0]=="U" && last[0]=="D" ||
                i==23 && (m[0]=="R" || m[0][0]=="L")) {
                continue;
            }
            scramble.push(m);
            break;
        }
    }

    scramble.push("R'", "U'", "F");

    elInput.value = scramble.join(" ");
    search();
});

for (let b of document.getElementsByClassName("key")) {
    let v = b.textContent;
    if (v=="←") {
        v = "\n";
    }
    b.addEventListener("click", () => {
        const t = elInput.value;
        const p = elInput.selectionStart || 0;
        let t2 = t.substring(0, p);
        let add = 0;
        if (0<p && t[p-1]!=" ") {
            t2 += " ";
            add++;
        }
        t2 += v;
        if (p<t.length && t[p]!=" ") {
            t2 += " ";
            add++;
        }
        add += v.length;
        t2 += t.substring(p);
        elInput.value = t2;
        setTimeout(() => {
            elInput.setSelectionRange(p+add, p+add);
        }, 0);
    });
}

elStop.addEventListener("click", () => {
    // 止めたあとすぐ次の探索ができるよう、新しいワーカーを準備しておく。
    startWorker();
    tabSearchEnd();
    resultsEnd();
    Opt.idle(false);

    elStart.style.display = "block";
    elStop.style.display = "none";
    elProgress.style.display = "none";
});

elStart.addEventListener("click", () => {
    search();
});

// ページを開いた時点でワーカーを起動し、探索表を作っておく。
startWorker();

// Best solution をコピー(手順 + 内訳)。
{
    const elCopy = document.getElementById("copy_solution");
    if (elCopy) {
        elCopy.addEventListener("click", async () => {
            const text = elSolutionMoves.textContent+" ("+elSolutionMovesNum.textContent+")\n\n"+(elSolutionPre.dataset.text||"");
            try {
                await navigator.clipboard.writeText(text);
                elCopy.textContent = "コピーしました";
            } catch (e) {
                elCopy.textContent = "コピー失敗";
            }
            setTimeout(() => { elCopy.textContent = "コピー"; }, 1500);
        });
    }
}

// ===== EO検索(画面下部に固定) =====
// 入力したEOのルートの項にジャンプする。
//  "(D' L) U R" のように括弧つき(NISS)でも、括弧なし・スペースなし・小文字でも探せる。
const elEOSearch = document.getElementById("eo_search");
const elEOSearchCount = document.getElementById("eo_search_count");
const elEOSearchPrev = document.getElementById("eo_search_prev");
const elEOSearchNext = document.getElementById("eo_search_next");
const elEOOptions = document.getElementById("eo_options");
let eoSearchHits = [];
let eoSearchPos = -1;
let eoSearchTimer = null;
const eoOptionSet = new Set();

// スライス X のエッジの残り方の説明(ワーカーの sliceState)
// 入れたスライスの軸(E, E', E2 はどれも E の1軸)
const insertAxes = insert => ["E", "M", "S"].filter(X => insert.some(i => i.move[0]==X));
// インサートの呼び名。2つの軸のスライスを入れるものだけが Double Slice
const insertName = insert => {
    const a = insertAxes(insert);
    return a.length==0 ? "" : a.length>1 ? "Double Slice" : "slice insertion";
};
function sliceStateText(X, st) {
    if (!st) return "中層の位置がずれる";
    if (st.type=="t") return "そろっている";
    if (st.type=="g") return "対角どうしの交換(g)";
    if (st.type=="p") {
        const [a, b] = st.axis.split("/");
        const k = X=="E" ? (st.axis=="R/L" ? "(r)" : "(f)") : "";
        return `${a}面の2つ・${b}面の2つをそれぞれ交換${k}`;
    }
    return `${st.type[0]}個のエッジがずれている`;
}

function eoSearchKeys(text) {
    const t = text.replace(/[’‘`´]/g, "'").toUpperCase();
    const tok = s => s.match(/[FBRLUD][2']?/g) || [];
    const m = t.match(/\(([^)]*)\)/);
    const inv = m ? tok(m[1]) : [];
    const nor = tok(m ? t.replace(m[0], " ") : t);
    const canonical = (inv.length>0 ? "("+inv.join(" ")+")" : "") + (inv.length>0 && nor.length>0 ? " " : "") + nor.join(" ");
    return {canonical, flat: [...inv, ...nor].join(" "), hasParen: !!m};
}

function addEOSearchOption(text) {
    if (!elEOOptions || eoOptionSet.has(text)) {
        return;
    }
    eoOptionSet.add(text);
    const o = document.createElement("option");
    o.value = text;
    elEOOptions.appendChild(o);
}

function resetEOSearch() {
    eoSearchHits = [];
    eoSearchPos = -1;
    eoOptionSet.clear();
    if (elEOOptions) {
        elEOOptions.textContent = "";
    }
    if (elEOSearchCount) {
        elEOSearchCount.textContent = "";
    }
}

function isShown(el) {
    for (let e = el; e && e!==document.body; e = e.parentElement) {
        if (e.style && e.style.display=="none") {
            return false;
        }
    }
    return true;
}

// 一致するEOの項を集める。完全一致を先に、部分一致を後に並べる。
function findEOHits() {
    const q = eoSearchKeys(elEOSearch.value);
    if (q.flat=="") {
        return {hits: [], exact: 0, hidden: 0};
    }
    const items = currentTab=="xdr"
        ? [...elXDRList.querySelectorAll(":scope > li.eo-item")]
        : [...elDRs.querySelectorAll(":scope > li.eo-item")];
    const exact = [], partial = [];
    let hidden = 0;
    for (const li of items) {
        const isExact = q.hasParen ? li.dataset.eoKey==q.canonical : li.dataset.eoFlat==q.flat;
        const isPartial = !isExact && (" "+li.dataset.eoFlat+" ").includes(" "+q.flat+" ");
        if (!isExact && !isPartial) {
            continue;
        }
        if (!isShown(li)) {
            hidden++;
            continue;
        }
        (isExact ? exact : partial).push(li);
    }
    return {hits: [...exact, ...partial], exact: exact.length, hidden};
}

function updateEOSearchCount(info) {
    if (elEOSearch.value.trim()=="") {
        elEOSearchCount.textContent = "";
        return;
    }
    if (info.hits.length==0) {
        elEOSearchCount.textContent = info.hidden>0 ? "非表示" : "なし";
        elEOSearchCount.title = info.hidden>0 ? "一致するEOはありますが、RZP/DRが見つからないなどで表示されていません" : "";
        return;
    }
    elEOSearchCount.title = info.exact>0 ? `完全一致 ${info.exact} 件` : "部分一致";
    elEOSearchCount.textContent = `${eoSearchPos>=0 ? eoSearchPos+1 : 0}/${info.hits.length}`;
}

function jumpToEOHit(pos) {
    const li = eoSearchHits[pos];
    if (!li) {
        return;
    }
    setTab(li.closest("#tab_xdr") ? "xdr" : "edh");
    if (li.closest("#drs")) treeOpen(li, true); else xtreeOpen(li, true);
    eoSearchPos = pos;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    li.scrollIntoView({behavior: reduce ? "auto" : "smooth", block: "start"});
    li.classList.remove("jump-hit");
    void li.offsetWidth;
    li.classList.add("jump-hit");
    setTimeout(() => li.classList.remove("jump-hit"), 1600);
}

function runEOSearch(step) {
    const info = findEOHits();
    const prev = eoSearchHits[eoSearchPos];
    eoSearchHits = info.hits;
    if (eoSearchHits.length==0) {
        eoSearchPos = -1;
    } else if (step===0) {
        eoSearchPos = 0;
        jumpToEOHit(0);
    } else if (step) {
        const cur = prev ? eoSearchHits.indexOf(prev) : -1;
        const n = eoSearchHits.length;
        jumpToEOHit(cur<0 ? (step>0 ? 0 : n-1) : (cur+step+n)%n);
    } else {
        eoSearchPos = prev ? eoSearchHits.indexOf(prev) : -1;
    }
    updateEOSearchCount(info);
    return info;
}

if (elEOSearch) {
    elEOSearch.addEventListener("input", () => {
        const info = runEOSearch();
        // 完全一致があれば、入力が落ち着いたところで自動でジャンプする。
        clearTimeout(eoSearchTimer);
        if (info.exact>0) {
            eoSearchTimer = setTimeout(() => runEOSearch(0), 350);
        }
    });
    elEOSearch.addEventListener("keydown", e => {
        if (e.key=="Enter") {
            e.preventDefault();
            clearTimeout(eoSearchTimer);
            runEOSearch(e.shiftKey ? -1 : 1);
        }
    });
    elEOSearchNext.addEventListener("click", () => runEOSearch(1));
    elEOSearchPrev.addEventListener("click", () => runEOSearch(-1));
}

// ===== DR-fe / wrong-axis / pseudo DR (EDH 以外のルート) =====
const XDR_KINDS = {
    fe: {label: "DR-fe", title: "Slice EO → DR-Xs(センターずれ・反転エッジあり) → スライスで DR"},
    wrong: {label: "wrong-axis", title: "EO軸と同じ軸の DR(wrong-axis DR)"},
    pseudo: {label: "pseudo DR", title: "8fe の DR-2s から2スライスで DR(DR-RLUD)"},
    eofree: {label: "EO-free", title: "Slice EO から、EO を揃えずに(トリガー内でEOが揃って)DR"},
    cofirst: {label: "CO-first", title: "EO を使わず、コーナーだけの DR(cDR)→ DR-fe → スライスで DR"},
};
const XDR_SLICE_NAME = {"U/D": "E-slice", "F/B": "S-slice", "R/L": "M-slice"};
const elXDRUse = document.getElementById("xdr_use");
const elXDRType = {};
for (const k of Object.keys(XDR_KINDS)) {
    elXDRType[k] = document.getElementById("xdr_type_"+k);
}
const elXDRSeoDepth = document.getElementById("xdr_seo_depth");
const elXDRXsDepth = document.getElementById("xdr_xs_depth");
const elXDRDRDepth = document.getElementById("xdr_dr_depth");
const elXDRMaxNumber = document.getElementById("xdr_max_number");
const elXDRNiss = document.getElementById("xdr_niss");
const elXDRUseEO = document.getElementById("xdr_use_eo");
const elXDRRzpDepth = document.getElementById("xdr_rzp_depth");
const elXDRRzpStep = document.getElementById("xdr_rzp_step");
const elXDRRestrict = document.getElementById("xdr_restrict");
const elXDRSwitch = document.getElementById("xdr_switch");
const elXDRLate = document.getElementById("xdr_late");
const elXDRFixNiss = document.getElementById("xdr_fix_niss");
const elXDRMaxHTR = document.getElementById("xdr_max_htr");
const elXDRMaxLS = document.getElementById("xdr_max_ls");
const elXDRMaxFin = document.getElementById("xdr_max_fin");
const elXDRTrig = [...document.querySelectorAll('input[id^="xdr_trig_"]')];
const elXDRCase = {};
for (const c of DR_CASES) elXDRCase[c] = document.getElementById("xdr_case_"+c);
const elXDRSection = document.getElementById("xdr_section");
const elXDRList = document.getElementById("xdr_list");
const elXDRStatus = document.getElementById("xdr_status");
const elXDRFilters = document.getElementById("xdr_filters");
const elXDRBody = document.getElementById("xdr_body");
const elXDRCdrDepth = document.getElementById("xdr_cdr_depth");
const elXDRCdrNiss = document.getElementById("xdr_cdr_niss");
const elXDRCoFeDepth = document.getElementById("xdr_cofe_depth");
const elXDRCoSwitch = document.getElementById("xdr_co_switch");

const XDR_DEFAULTS = {
    use: false,
    types: {fe: true, wrong: true, pseudo: true, eofree: true, cofirst: true},
    cdr_depth: 5, cdr_niss: "both", cofe_depth: 11, co_switch: "switch",
    seo_depth: 2, xs_depth: 9, dr_depth: 14, max_number: 8, niss: "both", use_eo: true,
    rzp_depth: 4, rzp_step: 99, restrict: false, trig: null, cases: null, switch_niss: "switch", late: true,
    fix_niss2: "switch", max_htr: 0, max_ls: 0, max_fin: 0,
};
{
    for (let i=0; i<=3; i++) elXDRSeoDepth.add(new Option(""+i, ""+i));
    for (let i=0; i<=7; i++) elXDRCdrDepth.add(new Option(""+i, ""+i));
    for (let i=4; i<=13; i++) elXDRCoFeDepth.add(new Option(""+i, ""+i));
    for (let i=0; i<=8; i++) elXDRRzpDepth.add(new Option(""+i, ""+i));
    elXDRRzpStep.add(new Option("—", "99"));
    for (let i=0; i<=8; i++) elXDRRzpStep.add(new Option(""+i, ""+i));
    for (let i=4; i<=12; i++) elXDRXsDepth.add(new Option(""+i, ""+i));
    for (let i=6; i<=16; i++) elXDRDRDepth.add(new Option(""+i, ""+i));
    for (let i=1; i<=64; i*=2) elXDRMaxNumber.add(new Option(""+i, ""+i));
    elXDRMaxNumber.add(new Option("All", "0"));
    for (const el of [elXDRMaxHTR, elXDRMaxLS, elXDRMaxFin]) fillMoveLimit(el);
    let c = null;
    try { c = JSON.parse(localStorage.getItem("dr_finder_xdr")); } catch (e) {}
    // 以前の既定(DR max depth 13)のまま保存された設定は、今の既定 14 に移す(1回だけ)
    if (c && !(c.ver>=2)) {
        if (c.dr_depth==13) c.dr_depth = 14;
        c.ver = 2;
    }
    applyXDRSettings({...XDR_DEFAULTS, ...(c || {}), types: {...XDR_DEFAULTS.types, ...((c && c.types) || {})}});
}
function applyXDRSettings(c) {
    elXDRUse.checked = c.use;
    for (const k of Object.keys(XDR_KINDS)) elXDRType[k].checked = !!c.types[k];
    elXDRSeoDepth.value = ""+c.seo_depth;
    elXDRXsDepth.value = ""+c.xs_depth;
    elXDRDRDepth.value = ""+c.dr_depth;
    elXDRMaxNumber.value = ""+c.max_number;
    elXDRNiss.value = c.niss;
    elXDRUseEO.checked = c.use_eo;
    elXDRRzpDepth.value = ""+c.rzp_depth;
    elXDRRzpStep.value = ""+(c.rzp_step===undefined ? 99 : c.rzp_step);
    elXDRRestrict.checked = !!c.restrict;
    elXDRSwitch.value = c.switch_niss || "switch";
    elXDRLate.checked = c.late!==false;
    elXDRFixNiss.value = c.fix_niss2 || "switch";
    elXDRMaxHTR.value = ""+(c.max_htr || 0);
    elXDRMaxLS.value = ""+(c.max_ls || 0);
    elXDRMaxFin.value = ""+(c.max_fin || 0);
    elXDRCdrDepth.value = ""+(c.cdr_depth ?? 5);
    elXDRCdrNiss.value = c.cdr_niss || "both";
    elXDRCoFeDepth.value = ""+(c.cofe_depth ?? 11);
    elXDRCoSwitch.value = c.co_switch || "switch";
    for (const el of elXDRTrig) el.checked = c.trig ? c.trig.includes(el.id.slice(9)) : true;
    for (const k of DR_CASES) elXDRCase[k].checked = c.cases ? c.cases.includes(k) : true;
    elXDRBody.classList.toggle("is-off", !c.use);
}
function resetXDRSettings() {
    applyXDRSettings(XDR_DEFAULTS);
}
function readXDRSettings() {
    const types = {};
    for (const k of Object.keys(XDR_KINDS)) types[k] = elXDRType[k].checked;
    const c = {
        use: elXDRUse.checked, types,
        seo_depth: +elXDRSeoDepth.value, xs_depth: +elXDRXsDepth.value, dr_depth: +elXDRDRDepth.value,
        max_number: +elXDRMaxNumber.value, niss: elXDRNiss.value, use_eo: elXDRUseEO.checked,
        rzp_depth: +elXDRRzpDepth.value, rzp_step: +elXDRRzpStep.value, restrict: elXDRRestrict.checked, switch_niss: elXDRSwitch.value, late: elXDRLate.checked,
        cdr_depth: +elXDRCdrDepth.value, cdr_niss: elXDRCdrNiss.value, cofe_depth: +elXDRCoFeDepth.value, co_switch: elXDRCoSwitch.value,
        ver: 2, fix_niss2: elXDRFixNiss.value, max_htr: +elXDRMaxHTR.value, max_ls: +elXDRMaxLS.value, max_fin: +elXDRMaxFin.value,
        trig: elXDRTrig.filter(el => el.checked).map(el => el.id.slice(9)),
        cases: DR_CASES.filter(k => elXDRCase[k].checked),
    };
    try { localStorage.setItem("dr_finder_xdr", JSON.stringify(c)); } catch (e) {}
    elXDRBody.classList.toggle("is-off", !c.use);
    return {
        use: c.use, types,
        seoMaxDepth: c.seo_depth, xsMaxDepth: c.xs_depth, drMaxDepth: c.dr_depth,
        maxNumber: toLimit(c.max_number), niss: c.niss, useEO: c.use_eo,
        rzpMaxDepth: c.rzp_depth, rzpStepMax: c.rzp_step===undefined ? 99 : c.rzp_step, restrictTrigger: c.restrict, rzpDRMs: c.trig, drCases: c.cases,
        switchAfterRZP: c.switch_niss=="switch",
        fixSwitch: c.fix_niss2=="switch",
        moveFilter: {htr: c.max_htr, ls: c.max_ls, fin: c.max_fin},
        lateFix: c.late,
        co: {cdrDepth: c.cdr_depth, cdrNiss: c.cdr_niss, feDepth: c.cofe_depth, switchNiss: c.co_switch=="switch",
            maxCDR: 150, perCDR: 3, maxFe: 400, timeLimit: 4000},
    };
}
for (const el of [elXDRUse, ...Object.values(elXDRType), elXDRSeoDepth, elXDRXsDepth, elXDRDRDepth, elXDRMaxNumber, elXDRNiss, elXDRUseEO,
    elXDRCdrDepth, elXDRCdrNiss, elXDRCoFeDepth, elXDRCoSwitch,
    elXDRRzpDepth, elXDRRzpStep, elXDRRestrict, elXDRSwitch, elXDRLate, elXDRFixNiss, elXDRMaxHTR, elXDRMaxLS, elXDRMaxFin,
    ...elXDRTrig, ...Object.values(elXDRCase)]) {
    el.addEventListener("input", search);
}

let xdrCounts = {};           // 種類 → DR の件数
let xdrBests = {};            // 種類 → 最短の解の手数
let xdrFilter = "all";
let xdrSubset = "";           // "" = すべて, "good" = 良 subset, それ以外は subset 名
let xdrStar = false;
let xdrSubsets = new Map();
let xdrGood = 0;
let xdrFilterTimer = 0;
let xdrNums = {seo: 0, xs: 0, dr: 0};
function xdrReset(settings) {
    elXDRList.textContent = "";
    xdrTree.clear();
    elXDRSection.style.display = settings.use ? "" : "none";
    document.getElementById("xdr_off").style.display = settings.use ? "none" : "";
    elXDRStatus.textContent = settings.use ? "探索中…" : "";
}
function xdrResultsReset() {
    xdrCounts = {};
    xdrBests = {};
    xdrSubsets = new Map();
    xdrGood = 0;
    xdrNums = {seo: 0, xs: 0, dr: 0};
    xtree = new Map();
    xsolOpen = null;
    elXDRList.classList.remove("hide-empty");
    elXTreeEmpty.style.display = "none";
    document.getElementById("xdr_title").style.display = "none";
    elXDRList.style.display = "none";
    xdrRank.reset();
    xdrRenderFilters();
    xdrStatsRender();
}
function xdrResultsEnd() {
    xdrRank.render();
    xdrRenderFilters();
    xdrStatsRender();
    xtreeSortNow();
    if (xtree.size>0) xtreeHideEmpty([...xtree.values()].some(t => t.n>0));
    if (elXDRStatus.textContent.startsWith("探索中")) elXDRStatus.textContent = "";
}
function xdrOnStart() {
    elXDRStatus.textContent = "探索中…";
}
function xdrRouteItems() {
    return [...elXDRList.querySelectorAll("li.xdr-route")];
}
function xdrOnEnd(data) {
    const t = [];
    if (xdrNums.seo==0) t.push("設定した範囲では見つかりませんでした");
    if (data.timedOut) t.push("時間制限で打ち切りました");
    if (data.tiesCut) t.push("最短と同じ手数の解は、制限時間内に見つかった分だけです");
    if (data.error) t.push("エラーで中断しました: "+data.error);
    elXDRStatus.textContent = t.join(" · ");
}
function xdrRenderFilters() {
    clearTimeout(xdrFilterTimer);
    xdrFilterTimer = 0;
    // 選択肢を開いているあいだは作り直さない
    if (document.activeElement && document.activeElement.closest && document.activeElement.closest("#xdr_filters select")) {
        xdrFilterTimer = setTimeout(xdrRenderFilters, 500);
        return;
    }
    const total = xdrNums.dr;
    const chip = (k, label, n, title) =>
        `<button type="button" class="xchip ${k=="all" ? "" : "k-"+k} ${xdrFilter==k ? "is-on" : ""}" data-k="${k}" title="${title}" ${k!="all" && !n ? "disabled" : ""}>${label} <b>${n}</b></button>`;
    const opt = (v, t) => `<option value="${v}" ${xdrSubset==v ? "selected" : ""}>${t}</option>`;
    const have = SUBSET_ORDER.filter(x => xdrSubsets.has(x) || x==xdrSubset);
    const old = elXDRFilters.querySelector(".chip-scroll"), sx = old ? old.scrollLeft : 0;
    elXDRFilters.innerHTML = `<div class="chip-scroll">` + chip("all", "すべて", total, "すべての DR") +
        Object.entries(XDR_KINDS).map(([k, v]) => chip(k, v.label, xdrCounts[k] || 0, v.title)).join("") +
        chip("late", "slice after HTR", xdrCounts.late || 0, "HTR のあとでスライス修正") + `</div>
        <select class="xselect ${xdrSubset ? "is-on" : ""}" aria-label="HTR subset で絞る" title="HTR subset で絞る">
            ${opt("", "subset")}${opt("good", `良 subset (${xdrGood})`)}${have.map(x => opt(x, `${x} (${xdrSubsets.get(x) || 0})`)).join("")}</select>
        <button type="button" class="xchip k-star ${xdrStar ? "is-on" : ""}" data-star="1" aria-pressed="${xdrStar}" title="★を付けた解だけ">★ <b>${xdrRank.starCount()}</b></button>`;
    elXDRFilters.querySelector(".chip-scroll").scrollLeft = sx;
    elXDRFilters.style.display = total>0 ? "" : "none";
}
function xdrMatch(x) {
    return (xdrFilter=="all" || (xdrFilter=="late" ? x.late : x.kind==xdrFilter)) &&
        (!xdrSubset || (xdrSubset=="good" ? x.good : x.subset==xdrSubset));
}
// 途中までのルートも含めてすべて。絞るときは、条件に合う DR があるところだけ。
function xdrApplyFilter() {
    const all = xdrFilter=="all" && !xdrSubset;
    for (const li of xdrRouteItems()) {
        const d = li.dataset;
        li.style.display = xdrMatch({kind: d.kind, late: d.late=="1", subset: d.subset, good: d.good=="1"}) ? "" : "none";
    }
    for (const li of elXDRList.querySelectorAll("li.xdr-none")) li.style.display = all ? "" : "none";
    const nodes = [...elXDRList.querySelectorAll("li.xdr-node")].reverse();   // 深い方から
    for (const li of nodes) {
        const show = all || [...li.querySelectorAll("li.xdr-route")].some(x => x.style.display!="none");
        li.style.display = show ? "" : "none";
    }
    xdrRank.limit = RANK_STEP;
    xdrRank.render();
}
elXDRFilters.addEventListener("click", e => {
    const b = e.target.closest("button");
    if (!b || b.disabled) return;
    if (b.dataset.star) xdrStar = !xdrStar;
    else xdrFilter = b.dataset.k;
    xdrApplyFilter();
    xdrRenderFilters();
});
elXDRFilters.addEventListener("change", e => {
    if (e.target.tagName!="SELECT") return;
    xdrSubset = e.target.value;
    e.target.blur();
    xdrApplyFilter();
    xdrRenderFilters();
});
// 見つかった数(種類ごとの件数と最短)
let xdrStatsTimer = 0;
function xdrCountChanged() {
    if (!xdrStatsTimer) xdrStatsTimer = setTimeout(xdrStatsRender, 200);
    if (!xdrFilterTimer) xdrFilterTimer = setTimeout(xdrRenderFilters, 200);
}
function xdrStatsRender() {
    clearTimeout(xdrStatsTimer);
    xdrStatsTimer = 0;
    document.getElementById("xstats_line").textContent = `sEO ${xdrNums.seo} · DR-Xs ${xdrNums.xs} · DR ${xdrNums.dr}`;
    const rows = [...Object.entries(XDR_KINDS).map(([k, v]) => [k, v.label]), ["late", "slice after HTR"]];
    document.getElementById("xstats_table").innerHTML = `<table><thead><tr><th>種類</th><th>DR</th><th>最短の解</th></tr></thead><tbody>${rows.map(([k, l]) =>
        `<tr><th>${l}</th><td class="${xdrCounts[k] ? "" : "z"}">${xdrCounts[k] || 0}</td><td class="${xdrBests[k] ? "" : "z"}">${xdrBests[k] ? xdrBests[k]+"手" : "—"}</td></tr>`).join("")}</tbody></table>`;
}

function xdrMoves(moves, inv) {
    return moves.length==0 ? "" : (inv ? `(${moves.join(" ")})` : moves.join(" "));
}
const xdrCFirst = drm => { const [e, c] = drm.slice(0, -1).split("e"); return `${c}c${e}e`; };
// sEO の段(ツリーの根)
function xdrSeoParts(r) {
    const inv = r.side=="inverse";
    if (r.cofirst) {
        // CO-first: 根は cDR(コーナーだけの DR、センター無視)
        const tags = inv ? [`<span class="tag is-light">NISS (inverse)</span>`] : [];
        return {label: "cDR", moves: xdrMoves(r.seo, inv), n: r.seo.length,
            meta: [`${r.cdrC} colors on ${r.cdrP}`, r.cdrC==r.cdrP ? "centers OK" : "centers off", ...(r.cdrCase ? [r.cdrCase] : [])], tags};
    }
    const label = r.fromEO ? "EO" : (r.mis ? "msEO" : "sEO");
    const moves = [xdrMoves(r.pre, !inv), xdrMoves(r.seo, inv)].filter(x => x).join(" ");
    const n = r.pre.length+r.seo.length;
    const meta = [`EO axis ${r.e}`, `${XDR_SLICE_NAME[r.c]} (${r.c} colors)`];
    const tags = [];
    if (r.mis) tags.push(`<span class="tag is-light" title="スライスエッジ4本がすべて Bad の Slice EO">misoriented</span>`);
    if (r.fromEO) tags.push(`<span class="tag is-light" title="EDH と同じ EO から">from EO</span>`);
    if (inv || r.pre.length>0) tags.push(`<span class="tag is-light">NISS${inv ? " (inverse)" : ""}</span>`);
    return {label, moves, n, meta, tags};
}
// sEO → RZP-Xs → DR-Xs の3段(DR まで届かなかったルートにも使う)
function xdrHeadParts(r, dr, H) {
    const inv = r.side=="inverse";
    const xsSide = r.xsSide || r.side;
    const invX = xsSide=="inverse";
    const switched = xsSide!=r.side;
    const rzpMoves = r.rzpMoves || [];
    const seo = xdrSeoParts(r);
    const n1 = seo.n, nr = rzpMoves.length, n2 = r.xsMoves.length;
    const partial = !r.fix;
    const xsIsDR = !partial && r.fix.length==0;
    const xsLabel = partial ? "DR-Xs" : (r.kind=="pseudo" ? "pseudo DR" : (xsIsDR ? "DR" : (r.cofirst ? "DR-fe" : `DR-${r.xs}s`)));
    const centers = r.P==r.c ? "centers OK" : "centers off";
    const xsMeta = xsIsDR
        ? [dr.axis, `${dr.htrSubset[2]}QT`, `HTR-${H.ecSwap(dr.HTRm)}`, dr.hyperParity, dr.htrSubset]
        : [`${r.c} colors on ${r.P}`, `${r.fe}fe`, centers, ...(r.xsCase ? [r.xsCase] : [])];
    const xsTags = [];
    if (switched) xsTags.push(`<span class="tag is-link is-light" title="${r.cofirst ? "cDR" : "RZP-Xs"} の後に NISS で反対側へ">NISS → ${xsSide}</span>`);
    if (r.trigger) xsTags.push(`<span class="tag is-light" title="DR trigger">trigger: ${r.trigger}</span>`);
    const sided = (html, side) => side=="inverse" ? html.replace('<div class="node', '<div data-side="inverse" class="node') : html;
    const seoHtml = H.nodeHtml({moves: seo.moves, kind: seo.label, count: H.countText(n1, 0, n1), metas: [seo.meta], tags: seo.tags});
    // DR-fe-○c○e: DR-fe(反転エッジを許す DR)までに直す bad の数。fe は数に入れず、本数を横に出す
    const q = r.rzpReal, drmItems = [`DR-fe-${xdrCFirst(r.rzpDRM || "0e0c")}`, `${r.c} colors on ${r.P}`, ...(q ? [`${q.fe}fe`] : [])];
    const drm = [`<b>${drmItems[0]}</b>`, ...drmItems.slice(1)], drmText = drmItems.join(", ");
    const rzpHtml = H.nodeHtml({moves: xdrMoves(rzpMoves, inv), kind: "RZP-Xs", count: H.countText(nr, 0, n1+nr),
        metas: [drm]});
    const xsHtml = H.nodeHtml({moves: xdrMoves(r.xsMoves, invX), kind: xsLabel, count: H.countText(n2, 0, n1+nr+n2), metas: [xsMeta], tags: xsTags});
    const keys = {
        seo: "s:"+r.seoId,
        rzp: `r:${r.seoId}|${rzpMoves.join(" ")}|${r.P}|${r.rzpDRM}`,
        xs: `x:${r.seoId}|${rzpMoves.join(" ")}|${r.P}|${xsSide}|${r.xsMoves.join(" ")}`,
    };
    const lines = r.cofirst ? [
        `${seo.moves}${seo.moves?" ":""}// cDR (${r.cdrC} colors on ${r.cdrP}${r.cdrCase ? ", "+r.cdrCase : ""}) (${n1}/${n1})`,
    ] : [
        `${seo.moves}${seo.moves?" ":""}// ${seo.label} (${r.e} axis, ${XDR_SLICE_NAME[r.c]}) (${n1}/${n1})`,
        `${xdrMoves(rzpMoves, inv)}${nr?" ":""}// RZP-Xs (${drmText}) (${nr}/${n1+nr})`,
    ];
    lines.push(
        `${xdrMoves(r.xsMoves, invX)}${n2?" ":""}// ${xsLabel} (${xsIsDR ? `${dr.axis}, ${dr.htrSubset}` : `${r.c} colors on ${r.P}, ${r.fe}fe${r.xsCase ? ", "+r.xsCase : ""}`}${r.trigger ? `, trigger ${r.trigger}` : ""}) (${n2}/${n1+nr+n2})`,
    );
    return {seoHtml: sided(seoHtml, r.side), rzpHtml: sided(rzpHtml, r.side), xsHtml: sided(xsHtml, xsSide), xsLabel, seoLabel: seo.label, keys, lines, xsIsDR, invX, n1, nr, n2};
}

// ツリーの節(sEO / RZP-Xs / DR-Xs)。なければ作る。
const xdrTree = new Map();
function xdrNode(parentUl, key, html, cls, side = "") {
    let n = xdrTree.get(key);
    if (!n) {
        const li = document.createElement("li");
        li.className = "xdr-node "+cls;
        if (side) li.dataset.side = side;       // 0手の行でも、どちら側の盤面かを再生ツールに伝える
        li.innerHTML = html;
        const ul = document.createElement("ul");
        ul.style.display = "none";
        li.appendChild(ul);
        parentUl.appendChild(li);
        if (xdrFilter!="all" || xdrSubset) li.style.display = "none";
        n = {li, ul};
        xdrTree.set(key, n);
    }
    return n;
}
function xdrSeoNode(r, H) {
    let n = xdrTree.get("s:"+r.seoId);
    if (n) return n;
    const seo = xdrSeoParts(r);
    const html = H.nodeHtml({moves: seo.moves, kind: seo.label, count: H.countText(seo.n, 0, seo.n), metas: [seo.meta], tags: seo.tags});
    n = xdrNode(elXDRList, "s:"+r.seoId, html, "xdr-seo eo-item", r.side);
    // 下部の EO 検索で、この sEO にも飛べるようにする
    const text = r.side=="inverse" ? xdrMoves(r.seo, true) : [xdrMoves(r.pre, true), r.seo.join(" ")].filter(x => x).join(" ");
    const key = eoSearchKeys(text);
    n.li.dataset.eoKey = key.canonical;
    n.li.dataset.eoFlat = key.flat;
    xtreeAdd(r.seoId, n.li);
    xdrNums.seo++;
    document.getElementById("xdr_title").style.display = "";
    elXDRList.style.display = "";
    if (text) addEOSearchOption(text);
    return n;
}
// sEO → RZP-Xs → DR-Xs の節をたどって、DR-Xs の子を入れる ul を返す
function xdrXsUl(r, dr, H) {
    const p = xdrHeadParts(r, dr, H);
    const s = xdrSeoNode(r, H);
    s.ul.style.display = "";
    // CO-first は RZP-Xs の段がない(cDR の下に DR-fe)
    const rz = r.cofirst ? s : xdrNode(s.ul, p.keys.rzp, p.rzpHtml, "xdr-rzp", r.side);
    rz.ul.style.display = "";
    if (!xdrTree.has(p.keys.xs)) { xdrNums.xs++; xtreeCount(r.seoId); }
    const xs = xdrNode(rz.ul, p.keys.xs, p.xsHtml, "xdr-xs", r.xsSide || r.side);
    xs.ul.style.display = "";
    return {ul: xs.ul, parts: p};
}

function xdrAddSeo(data, H) {
    xdrSeoNode({...data.seo, seoId: data.seo.id}, H);
    xdrCountChanged();
}
// DR-Xs まで(スライス修正で DR にできなかった)
function xdrAddPartial(data, H) {
    const r = data.route;
    const {ul} = xdrXsUl(r, null, H);
    const li = document.createElement("li");
    li.className = "xdr-none";
    li.innerHTML = `<p class="sub">DR: 見つからず(スライス修正が DR max depth 以内にない)</p>`;
    if (xdrFilter!="all" || xdrSubset) li.style.display = "none";
    ul.appendChild(li);
    xdrCountChanged();
}

function xdrAdd(data, H) {
    const r = data.route, dr = data.dr, finish = data.finish;
    const kind = XDR_KINDS[r.kind];
    const htrMoves = r.htrMoves || [];
    const n3 = r.fix.length, nh = htrMoves.length;
    const drMeta = [dr.axis, `${dr.htrSubset[2]}QT`, `HTR-${H.ecSwap(dr.HTRm)}`, dr.hyperParity, dr.htrSubset];

    let num = null, solution = "";
    let route = null;
    if (finish) {
        route = routeSolutionOf(finish, H.buildCleanedMoves(dr.rzp.eo, dr.rzp, dr, finish));
        num = route.num;
        solution = route.moves;
    }
    // 同じ解になるものは1つだけ表示する
    if (solution && xdrRouteItems().some(x => x.dataset.solution==solution)) {
        return;
    }

    const {ul, parts: p} = xdrXsUl(r, dr, H);
    const n1 = p.n1, nr = p.nr, n2 = p.n2, invX = p.invX;
    const xsSide = r.xsSide || r.side, fixSide = r.fixSide || xsSide;
    const invF = fixSide=="inverse";        // スライス修正(DR)の側(DR-Xs の後に NISS したときは反対側)
    // DR-Xs の後の段(HTR / スライス修正 / DR / finish)
    let steps = "";
    if (r.late) {
        // スライス修正を HTR の後に回す: DR-Xs のまま HTR(スライスは無視)→ スライス修正で DR+HTR
        steps += H.nodeHtml({moves: xdrMoves(htrMoves, invX), kind: "HTR", count: H.countText(nh, 0, n1+nr+n2+nh),
            tags: [`<span class="tag is-light" title="センター・fe を無視して、${r.P} 軸で HTR(コーナーとエッジの位置)に">slices ignored</span>`],
            metas: [[`on ${r.P}`, "HTR (centers / fe ignored)", `${r.fe}fe kept`]]});
    }
    if (!p.xsIsDR) {
        const fixTags = [`<span class="tag is-light slice-tag" title="向かい合う面の四分の一回転の組(スライス)の数">${r.xs} slice${r.xs==1?"":"s"}</span>`];
        if (fixSide!=xsSide) fixTags.unshift(`<span class="tag is-link is-light" title="DR-Xs の後に NISS で反対側へ">NISS → ${fixSide}</span>`);
        steps += H.nodeHtml({moves: xdrMoves(r.fix, invF), kind: r.late ? "Slice" : "DR", count: H.countText(n3, 0, r.total),
            tags: fixTags, metas: [drMeta]});
    }
    if (finish) {
        steps += H.finishStagesHtml(finish, dr, num);
    } else {
        steps += H.nodeHtml({moves: "", kind: "finish", count: `&gt; ${finishMaxDepth}`,
            metas: [["finish が Finish max depth 以内で見つかりませんでした"]]});
    }

    // コピー用テキスト
    const lines = [...p.lines];
    if (r.late) {
        lines.push(`${xdrMoves(htrMoves, invX)} // HTR (slices ignored, on ${r.P}) (${nh}/${n1+nr+n2+nh})`);
    }
    if (!p.xsIsDR) {
        lines.push(`${xdrMoves(r.fix, invF)} // ${r.late ? "slice fix → DR+HTR" : "DR"}${fixSide!=xsSide ? ` (NISS → ${fixSide})` : ""} (${dr.axis}, ${r.xs} slice${r.xs==1?"":"s"}, HTR-${H.ecSwap(dr.HTRm)}, ${dr.htrSubset}) (${n3}/${r.total})`);
    }
    if (finish) {
        lines.push(H.finishStagesText(finish, dr, num));
        if (!lines.join("\n").includes("Solution: ")) lines.push(`Solution: ${solution} (${num})`);
    }

    const headTop = `
        <div class="xdr-head">
            <span class="xchip k-${r.kind} is-on" title="${kind.title}">${kind.label}</span>
            <span class="tag is-light" title="DR case (QT)">${dr.htrSubset} · ${dr.htrSubset[2]}QT</span>
            ${r.late ? `<span class="xchip k-late is-on" title="DR-Xs のまま HTR を作り、その後でスライス修正">slice after HTR</span>` : ""}
            <span class="xdr-num">DR <b>${r.total}</b>${num!==null ? ` → <b>${num}</b>` : ""}</span>
            <button type="button" class="button is-small is-light xdr-copy">コピー</button>
        </div>`;
    const bindCopy = el => el.querySelector(".xdr-copy").addEventListener("click", async e => {
        const b = e.currentTarget;
        try { await navigator.clipboard.writeText(lines.join("\n")); b.textContent = "コピーしました"; } catch (err) { b.textContent = "コピー失敗"; }
        setTimeout(() => { b.textContent = "コピー"; }, 1500);
    });

    const li = document.createElement("li");
    li.dataset.solution = solution;
    li.className = "xdr-route k-"+r.kind;
    li.dataset.kind = r.kind;
    li.dataset.late = r.late ? "1" : "0";
    li.dataset.num = ""+(num ?? 999);
    li.dataset.rid = r.id;
    li.dataset.subset = dr.htrSubset;
    const good = drQuality(dr)=="good";
    li.dataset.good = good ? "1" : "0";
    li.innerHTML = `${headTop}<div class="steps">${steps}</div>`;
    bindCopy(li);
    ul.appendChild(li);
    xtreeCount(r.seoId, num);

    xdrNums.dr++;
    xdrSubsets.set(dr.htrSubset, (xdrSubsets.get(dr.htrSubset) || 0)+1);
    if (good) xdrGood++;
    for (const k of [r.kind, ...(r.late ? ["late"] : [])]) {
        xdrCounts[k] = (xdrCounts[k] || 0)+1;
        if (num!==null) xdrBests[k] = Math.min(xdrBests[k] || 99, num);
    }
    if (num!==null) {
        if (tabState.xdr.best===null || num<tabState.xdr.best) setTabBest("xdr", num);
        // HTR の後でスライス修正するルートは、修正した所で DR と HTR が同時にできる
        const htr = r.late ? r.total : H.finishHTRTotal(finish, dr, num);
        const xsTotal = n1+nr+n2;
        const label = p.seoLabel;
        xdrRank.add({
            id: r.id, num, sol: solution, kind: r.kind, late: !!r.late, subset: dr.htrSubset, good, axis: dr.axis,
            eo: n1, dr: r.total, htr, how: H.finishHow(finish),
            steps: [`${label} ${n1}`, ...(r.cofirst ? [] : [`RZP-Xs ${n1+nr}`]), `${p.xsLabel} ${xsTotal}`,
                ...(p.xsIsDR ? [] : [r.late ? `DR+HTR ${r.total}` : `DR ${r.total}`]), ...(r.late || htr===null ? [] : [`HTR ${htr}`])],
            badge: `<span class="xchip k-${r.kind} is-on" title="${kind.title}">${kind.label}</span>${r.late ? `<span class="xchip k-late is-on">slice after HTR</span>` : ""}`,
            html: () => `<div class="steps">${p.seoHtml}${r.cofirst ? "" : p.rzpHtml}${p.xsHtml}${steps}</div>`,
            text: () => lines.join("\n"),
        });
    }
    if (xdrFilter!="all" || xdrSubset) li.style.display = "none", xdrApplyFilter();
    xdrCountChanged();
}

// ===== EDH / non-EDH タブ =====
const TABS = ["edh", "xdr", "opt"];
const tabState = {
    edh: {best: null, running: false, off: false},
    xdr: {best: null, running: false, off: true},
    opt: {best: null, running: false, off: false, text: null},
};
let currentTab = "edh";
try { const t = localStorage.getItem("dr_finder_tab"); if (TABS.includes(t)) currentTab = t; } catch (e) {}
function renderTabBest(t) {
    const st = tabState[t];
    const el = document.getElementById(`tab_${t}_best`);
    let text, muted = true;
    if (st.off) text = "off";
    else if (st.best!==null) { text = ""+st.best; muted = false; }
    else if (st.text) text = st.text;
    else if (st.running) text = "…";
    else text = "—";
    el.textContent = text;
    el.classList.toggle("is-muted", muted);
    el.title = st.off ? "探索オフ" : (st.best!==null ? `最短 ${st.best} 手` : (st.running ? "探索中" : "見つかっていません"));
}
function setTabBest(t, n) {
    tabState[t].best = n;
    renderTabBest(t);
}
function tabSearchStart(xdrUse) {
    tabState.edh = {best: null, running: true, off: false};
    tabState.xdr = {best: null, running: xdrUse, off: !xdrUse};
    TABS.forEach(renderTabBest);
}
function tabSearchEnd() {
    for (const t of ["edh", "xdr"]) tabState[t].running = false;
    TABS.forEach(renderTabBest);
}
function setTab(t) {
    currentTab = t;
    for (const k of TABS) {
        const on = k==t;
        const b = document.getElementById("tabbtn_"+k);
        b.classList.toggle("is-active", on);
        b.setAttribute("aria-selected", on ? "true" : "false");
        b.tabIndex = on ? 0 : -1;
        document.getElementById("tab_"+k).hidden = !on;
    }
    try { localStorage.setItem("dr_finder_tab", t); } catch (e) {}
}
for (const k of TABS) {
    const b = document.getElementById("tabbtn_"+k);
    b.addEventListener("click", () => setTab(k));
    b.addEventListener("keydown", e => {
        if (e.key=="ArrowLeft" || e.key=="ArrowRight") {
            const i = TABS.indexOf(k);
            const n = TABS[(i+(e.key=="ArrowRight" ? 1 : TABS.length-1))%TABS.length];
            setTab(n);
            document.getElementById("tabbtn_"+n).focus();
            e.preventDefault();
        }
    });
}
document.getElementById("xdr_enable").addEventListener("click", () => {
    elXDRUse.checked = true;
    search();
});
tabState.xdr.off = !elXDRUse.checked;
TABS.forEach(renderTabBest);
setTab(currentTab);

// 打ち消しの整理(ワーカーの simplifyMoves と同じ)
function simplifyMovesJS(moves) {
    const amt = m => m.length==1 ? 1 : (m[1]=="2" ? 2 : 3);
    const str = (f, a) => a==1 ? f : (a==2 ? f+"2" : f+"'");
    const opp = {U: "D", D: "U", F: "B", B: "F", R: "L", L: "R"};
    let list = moves.map(m => ({f: m[0], a: amt(m)}));
    let changed = true;
    while (changed) {
        changed = false;
        const out = [];
        for (const x of list) {
            const n = out.length;
            if (n>0 && out[n-1].f==x.f) {
                out[n-1].a = (out[n-1].a+x.a)%4;
                if (out[n-1].a==0) out.pop();
                changed = true;
            } else if (n>1 && out[n-2].f==x.f && out[n-1].f==opp[x.f]) {
                out[n-2].a = (out[n-2].a+x.a)%4;
                if (out[n-2].a==0) out.splice(n-2, 1);
                changed = true;
            } else {
                out.push({...x});
            }
        }
        list = out;
    }
    return list.map(x => str(x.f, x.a));
}

// 表示する解: HTR → LS → スライスインサートの解が見つかればそれ、なければ DR moves で最短の finish
function routeSolutionOf(finish, fallbackMoves) {
    const d = finish && finish.stages && finish.stages.deep;
    if (d && d.solution) {
        return {moves: d.solution.join(" "), num: d.solution.length};
    }
    const b = finish && finish.stages && finish.stages.breaking;
    if (b && b.solution) {
        return {moves: b.solution.join(" "), num: b.solution.length};
    }
    const x = finish && finish.stages && finish.stages.lsx;
    if (x && x.insert && x.solution) {
        return {moves: x.solution.join(" "), num: x.solution.length};
    }
    // 打ち消しを整理した解の手数(NISS の継ぎ目の打ち消しも含む)
    return {moves: fallbackMoves, num: fallbackMoves.trim().split(/\s+/).filter(x => x).length};
}


// ===== スクランブル履歴 =====
//  探索が終わったスクランブルを保存し、ポップアップの一覧から選べる。
const HISTORY_KEY = "dr_finder_history";
const elHistoryModal = document.getElementById("history_modal");
const elHistoryList = document.getElementById("history_list");
function loadHistory() {
    try { return JSON.parse(localStorage.getItem(HISTORY_KEY)) || []; } catch (e) { return []; }
}
function saveHistory(h) {
    try { localStorage.setItem(HISTORY_KEY, JSON.stringify(h.slice(0, 100))); } catch (e) {}
}
function addHistory(text) {
    const t = (text || "").trim();
    if (!t) return;
    const best = [...document.querySelectorAll(".rtab-best")].map(x => x.textContent.trim());
    let h = loadHistory();
    const now = Date.now();
    // 入力の途中で探したもの(直前の項目の続き・削った形)は置き換える
    if (h.length>0 && now-h[0].time<120000 && (t.startsWith(h[0].text) || h[0].text.startsWith(t))) h.shift();
    h = h.filter(x => x.text!=t);
    h.unshift({text: t, time: now, edh: best[0] || "", xdr: best[1] || ""});
    saveHistory(h);
    if (!elHistoryModal.hidden) renderHistory();
}
function renderHistory() {
    const h = loadHistory();
    elHistoryList.textContent = "";
    if (h.length==0) {
        const li = document.createElement("li");
        li.className = "hist-empty";
        li.textContent = "まだ履歴がありません。探索が終わったスクランブルがここに残ります。";
        elHistoryList.appendChild(li);
        return;
    }
    h.forEach((x, i) => {
        const li = document.createElement("li");
        const pick = document.createElement("button");
        pick.type = "button";
        pick.className = "hist-pick";
        const d = new Date(x.time);
        const pad = n => String(n).padStart(2, "0");
        const when = `${d.getFullYear()}/${pad(d.getMonth()+1)}/${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
        const best = [x.edh && x.edh!="—" ? `EDH ${x.edh}` : "", x.xdr && x.xdr!="—" ? `non-EDH ${x.xdr}` : ""].filter(Boolean).join(" · ");
        pick.innerHTML = `<span class="hist-scr"></span><span class="hist-meta"></span>`;
        pick.querySelector(".hist-scr").textContent = x.text;
        pick.querySelector(".hist-meta").textContent = when+(best ? " · best "+best : "");
        pick.addEventListener("click", () => {
            elInput.value = x.text;
            closeHistory();
            search();
        });
        const del = document.createElement("button");
        del.type = "button";
        del.className = "hist-del";
        del.title = "この履歴を削除";
        del.setAttribute("aria-label", "この履歴を削除");
        del.textContent = "×";
        del.addEventListener("click", () => {
            const hh = loadHistory();
            hh.splice(i, 1);
            saveHistory(hh);
            renderHistory();
        });
        li.append(pick, del);
        elHistoryList.appendChild(li);
    });
}
function openHistory() {
    renderHistory();
    elHistoryModal.hidden = false;
    document.getElementById("history_close").focus();
}
function closeHistory() {
    elHistoryModal.hidden = true;
}
document.getElementById("history_open").addEventListener("click", openHistory);
document.getElementById("history_close").addEventListener("click", closeHistory);
document.getElementById("history_clear").addEventListener("click", () => {
    saveHistory([]);
    renderHistory();
});
elHistoryModal.addEventListener("click", e => { if (e.target==elHistoryModal) closeHistory(); });
document.addEventListener("keydown", e => { if (e.key=="Escape" && !elHistoryModal.hidden) closeHistory(); });

// ===== 設定のプリセット =====
//  設定欄のすべての入力(EDH・non-EDH)を名前をつけて保存し、呼び出す。
const PRESET_KEY = "dr_finder_presets";
const elPresetList = document.getElementById("preset_list");
const elPresetName = document.getElementById("preset_name");
const elPresetMsg = document.getElementById("preset_msg");
const PRESET_SKIP = new Set(["preset_list", "preset_name"]);
function settingControls() {
    return [...document.querySelectorAll("#settings_panel input[id], #settings_panel select[id]")].filter(el => !PRESET_SKIP.has(el.id));
}
function loadPresets() {
    try { return JSON.parse(localStorage.getItem(PRESET_KEY)) || []; } catch (e) { return []; }
}
function savePresets(p) {
    try { localStorage.setItem(PRESET_KEY, JSON.stringify(p)); } catch (e) {}
}
function renderPresets(selected) {
    const p = loadPresets();
    elPresetList.textContent = "";
    if (p.length==0) elPresetList.add(new Option("(保存したプリセットはありません)", ""));
    for (const x of p) elPresetList.add(new Option(x.name, x.name));
    if (selected) elPresetList.value = selected;
}
function presetMessage(t) {
    elPresetMsg.textContent = t;
}
document.getElementById("preset_save").addEventListener("click", () => {
    const name = elPresetName.value.trim() || `Preset ${new Date().toLocaleString()}`;
    const values = {};
    for (const el of settingControls()) values[el.id] = el.type=="checkbox" ? el.checked : el.value;
    const p = loadPresets().filter(x => x.name!=name);
    p.push({name, values, time: Date.now()});
    savePresets(p);
    renderPresets(name);
    elPresetName.value = "";
    presetMessage(`「${name}」を保存しました。`);
});
document.getElementById("preset_load").addEventListener("click", () => {
    const x = loadPresets().find(x => x.name==elPresetList.value);
    if (!x) return;
    // 値を入れてから表示の切り替え(input イベント)を流し、最後に1回だけ探索する
    suppressSearch = true;
    try {
        for (const el of settingControls()) {
            if (!(el.id in x.values)) continue;
            if (el.type=="checkbox") el.checked = !!x.values[el.id];
            else el.value = x.values[el.id];
        }
        for (const el of settingControls()) el.dispatchEvent(new Event("input"));
    } finally {
        suppressSearch = false;
    }
    presetMessage(`「${x.name}」を読み込みました。`);
    search();
});
document.getElementById("preset_delete").addEventListener("click", () => {
    const name = elPresetList.value;
    if (!name) return;
    savePresets(loadPresets().filter(x => x.name!=name));
    renderPresets();
    presetMessage(`「${name}」を削除しました。`);
});
renderPresets();


// ===== EDH の表示切り替え(RZP / AR)=====
//  non-EDH の DR-fe / wrong-axis と同じく、チップで RZP 経由・AR 経由のルートだけを表示できる。
const elEDHFilters = document.getElementById("edh_filters");
let edhFilter = "all";
let edhSubset = "";          // "" = すべて, "good" = 良 subset, それ以外は subset 名
let edhStar = false;
let edhCounts = {rzp: 0, ar: 0};
let edhSubsets = new Map();
let edhGood = 0;
let edhFilterTimer = 0;
const SUBSET_ORDER = ["0c0", "0c3", "0c4", "4a1", "4a2", "4a3", "4a4", "4b2", "4b3", "4b4", "4b5", "2c3", "2c4", "2c5"];
function edhRenderFilters() {
    clearTimeout(edhFilterTimer);
    edhFilterTimer = 0;
    // 選択肢を開いているあいだは作り直さない
    if (document.activeElement && document.activeElement.closest && document.activeElement.closest("#edh_filters select")) {
        edhFilterTimer = setTimeout(edhRenderFilters, 500);
        return;
    }
    const total = edhCounts.rzp+edhCounts.ar;
    const chip = (k, label, n, title) =>
        `<button type="button" class="xchip ${k=="all" ? "" : "k-"+k} ${edhFilter==k ? "is-on" : ""}" data-k="${k}" title="${title}" ${k!="all" && !n ? "disabled" : ""}>${label} <b>${n}</b></button>`;
    const opt = (v, t) => `<option value="${v}" ${edhSubset==v ? "selected" : ""}>${t}</option>`;
    const have = SUBSET_ORDER.filter(x => edhSubsets.has(x) || x==edhSubset);
    elEDHFilters.innerHTML =
        chip("all", "すべて", total, "すべての DR") +
        chip("rzp", "RZP", edhCounts.rzp, "EO → RZP → DR") +
        chip("ar", "AR", edhCounts.ar, "EO → AR → DR(DR 軸の quarter turn なし)") +
        `<select class="xselect ${edhSubset ? "is-on" : ""}" aria-label="HTR subset で絞る" title="HTR subset で絞る">
            ${opt("", "subset")}${opt("good", `良 subset (${edhGood})`)}${have.map(x => opt(x, `${x} (${edhSubsets.get(x) || 0})`)).join("")}</select>` +
        `<button type="button" class="xchip k-star ${edhStar ? "is-on" : ""}" data-star="1" aria-pressed="${edhStar}" title="★を付けた解だけ">★ <b>${edhRank.starCount()}</b></button>`;
    elEDHFilters.style.display = total>0 ? "" : "none";
}
function edhMatch(x) {
    return (edhFilter=="all" || (edhFilter=="ar")==x.ar) && (!edhSubset || (edhSubset=="good" ? x.good : x.subset==edhSubset));
}
function edhApplyFilter() {
    elDRs.classList.toggle("only-rzp", edhFilter=="rzp");
    elDRs.classList.toggle("only-ar", edhFilter=="ar");
    let css = "";
    if (edhSubset) {
        const m = edhSubset=="good" ? `[data-good="1"]` : `[data-subset="${edhSubset}"]`;
        css = `#drs li.dr-item:not(${m}) { display: none !important; }
            #drs li.dr-popup-li:not(:has(li.dr-item${m})), #drs > li.eo-item:not(:has(li.dr-item${m})),
            #drs li.edh-route-rzp:not(:has(li.dr-item${m})), #drs li.edh-route-ar:not(:has(li.dr-item${m})) { display: none !important; }`;
    }
    document.getElementById("subset_css").textContent = css;
    edhRank.limit = RANK_STEP;
    edhRank.render();
}
function edhCountRoute(k, dr) {
    edhCounts[k]++;
    edhSubsets.set(dr.htrSubset, (edhSubsets.get(dr.htrSubset) || 0)+1);
    if (drQuality(dr)=="good") edhGood++;
    if (!edhFilterTimer) edhFilterTimer = setTimeout(edhRenderFilters, 200);
}
function edhResetFilters() {
    edhCounts = {rzp: 0, ar: 0};
    edhSubsets = new Map();
    edhGood = 0;
    edhRenderFilters();
}
elEDHFilters.addEventListener("click", e => {
    const b = e.target.closest("button");
    if (!b || b.disabled) return;
    if (b.dataset.star) edhStar = !edhStar;
    else edhFilter = b.dataset.k;
    edhApplyFilter();
    edhRenderFilters();
});
elEDHFilters.addEventListener("change", e => {
    if (e.target.tagName!="SELECT") return;
    edhSubset = e.target.value;
    e.target.blur();
    edhApplyFilter();
    edhRenderFilters();
});

// ===== ★(残しておきたい解)。スクランブルごとに保存する =====
const STAR_KEY = "dr_finder_stars";
let starScramble = "";
let stars = new Map();        // 解 → {num, text}
function loadStars(scr) {
    starScramble = scr;
    stars = new Map();
    try { stars = new Map((JSON.parse(localStorage.getItem(STAR_KEY)) || {})[scr] || []); } catch (e) {}
}
function saveStars() {
    try {
        const all = JSON.parse(localStorage.getItem(STAR_KEY)) || {};
        delete all[starScramble];
        if (stars.size>0) all[starScramble] = [...stars];
        const keys = Object.keys(all);
        for (const k of keys.slice(0, Math.max(0, keys.length-100))) delete all[k];
        localStorage.setItem(STAR_KEY, JSON.stringify(all));
    } catch (e) {}
}

// ===== 解の一覧(短い順)。EDH と non-EDH で同じものを使う =====
//  項目: {id, num, sol, subset, good, axis, eo, dr, htr, steps: ["EO 3", …], badge, how, html(), text()}
const RANK_STEP = 10;
// 向かい合う面の順番だけが違う解(R L と L R)は同じ解とみなす
function canonSol(sol) {
    const m = sol.split(" "), ax = {U: 0, D: 0, F: 1, B: 1, R: 2, L: 2};
    for (let i=0; i+1<m.length; i++) {
        if (m[i][0]!=m[i+1][0] && ax[m[i][0]]==ax[m[i+1][0]] && m[i]>m[i+1]) [m[i], m[i+1]] = [m[i+1], m[i]];
    }
    return m.join(" ");
}
function makeRank(tab, root, pre, opt) {
    const el = k => document.getElementById(pre+k);
    const elRoot = document.getElementById(root), elList = el("list"), elMore = el("more"), elSort = el("sort"), elCopyAll = el("copy");
    const R = {items: new Map(), open: new Set(), limit: RANK_STEP, shown: new Map()};
    let timer = 0;
    R.status = t => { el("status").textContent = t; };
    R.statusText = () => el("status").textContent;
    R.add = x => {
        R.items.set(x.id, x);
        if (!timer) timer = setTimeout(R.render, 250);
    };
    R.reset = () => {
        R.items = new Map();
        R.open = new Set();
        R.limit = RANK_STEP;
        R.status("");
        R.render();
    };
    // ★の数: このタブで付けたもの + このタブの結果にもあるもの
    R.starCount = () => {
        const sols = new Set([...R.items.values()].map(x => x.sol));
        return [...stars].filter(([sol, v]) => (v.tab || "edh")==tab || sols.has(sol)).length;
    };
    // 同じ解になるルートは1つにまとめる(DR が短いものを代表に)
    R.groups = (match = x => true) => {
        const g = new Map();
        for (const x of R.items.values()) {
            if (!match(x)) continue;
            const k = x.key || (x.key = canonSol(x.sol));
            const y = g.get(k);
            if (!y) g.set(k, {x, n: 1});
            else { y.n++; if (x.dr<y.x.dr) y.x = x; }
        }
        return [...g.values()];
    };
    const sorted = g => {
        const key = {num: x => [x.num, x.dr], dr: x => [x.dr, x.num], htr: x => [x.htr===null ? 99 : x.htr, x.num], eo: x => [x.eo, x.num, x.dr]}[elSort.value];
        return g.sort((a, b) => {
            const p = key(a.x), q = key(b.x);
            for (let i=0; i<p.length; i++) if (p[i]!=q[i]) return p[i]-q[i];
            return a.x.dr-b.x.dr;
        });
    };
    const body = (li, x) => {
        const box = li.querySelector(".rk-body");
        box.hidden = false;
        box.innerHTML = `<div class="rk-acts">
                <button type="button" class="button is-small is-link is-light" data-act="play">▶ 再生</button>
                <button type="button" class="button is-small is-light" data-act="copy">コピー</button>
                <button type="button" class="button is-small is-light" data-act="tree">ツリーで見る</button>
            </div>${x.html()}`;
    };
    R.render = () => {
        clearTimeout(timer);
        timer = 0;
        const starOnly = opt.starOnly();
        const g = sorted(R.groups(x => opt.match(x) && (!starOnly || stars.has(x.sol))));
        const saved = starOnly ? [...stars].filter(([sol, v]) => (v.tab || "edh")==tab && !g.some(y => y.x.sol==sol)) : [];
        elRoot.style.display = R.items.size>0 || saved.length>0 ? "" : "none";
        elList.textContent = "";
        R.shown = new Map();
        for (const {x, n} of g.slice(0, R.limit)) {
            const li = document.createElement("li");
            li.className = "rk";
            li.dataset.sol = x.sol;
            const open = R.open.has(x.sol), star = stars.has(x.sol);
            li.innerHTML = `<button type="button" class="rk-main" aria-expanded="${open}">
                    <span class="rk-n">${x.num}</span>
                    <span class="rk-txt"><span class="rk-sol">${x.sol}</span>
                    <span class="rk-sub">${x.badge || ""}<span>${x.steps.join(" → ")}</span><span>${x.axis}</span><span class="${x.good ? "is-good" : ""}">${x.subset}</span>${x.how ? `<span class="is-how">${x.how}</span>` : ""}${n>1 ? `<span title="同じ解になるルートの数">×${n}</span>` : ""}</span></span>
                </button>
                <button type="button" class="rk-star ${star ? "is-on" : ""}" aria-pressed="${star}" aria-label="★を付ける">${star ? "★" : "☆"}</button>
                <div class="rk-body" hidden></div>`;
            if (open) body(li, x);
            elList.appendChild(li);
            R.shown.set(x.sol, x);
        }
        // 前の設定で★を付けた、今の結果にない解
        for (const [sol, v] of saved) {
            const li = document.createElement("li");
            li.className = "rk";
            li.dataset.sol = sol;
            li.innerHTML = `<div class="rk-main"><span class="rk-n">${v.num}</span><span class="rk-txt"><span class="rk-sol">${sol}</span><span class="rk-sub"><span>今の設定の結果にはない解</span></span></span></div>
                <button type="button" class="rk-star is-on" aria-pressed="true" aria-label="★を外す">★</button>`;
            elList.appendChild(li);
        }
        if (g.length+saved.length==0) elList.innerHTML = `<li class="rk-none">${starOnly ? "★を付けた解はまだありません。☆を押すと残せます。" : "この条件に合う解はありません。"}</li>`;
        elMore.style.display = g.length>R.limit ? "" : "none";
        elMore.textContent = `もっと見る(残り ${g.length-R.limit} 件)`;
        elCopyAll.style.display = stars.size>0 ? "" : "none";
        if (opt.after) opt.after();
    };
    elSort.addEventListener("change", () => { R.limit = RANK_STEP; R.render(); });
    elMore.addEventListener("click", () => { R.limit += 20; R.render(); });
    elCopyAll.addEventListener("click", async e => {
        const b = e.currentTarget;
        const t = [starScramble, ...[...stars].sort((a, c) => a[1].num-c[1].num).map(([sol, v]) => v.text || `Solution: ${sol} (${v.num})`)].join("\n\n");
        try { await navigator.clipboard.writeText(t); b.textContent = "コピーしました"; } catch (err) { b.textContent = "コピー失敗"; }
        setTimeout(() => { b.textContent = "★をまとめてコピー"; }, 1500);
    });
    elList.addEventListener("click", async e => {
        const li = e.target.closest("li.rk");
        if (!li) return;
        const sol = li.dataset.sol, x = R.shown.get(sol);
        if (e.target.closest(".rk-star")) {
            if (stars.has(sol)) stars.delete(sol);
            else if (x) stars.set(sol, {num: x.num, text: x.text(), tab});
            saveStars();
            edhRank.render();
            xdrRank.render();
            edhRenderFilters();
            xdrRenderFilters();
            return;
        }
        if (!x) return;
        const act = e.target.closest("button[data-act]");
        if (act) {
            if (act.dataset.act=="play") Player.open(li.querySelector(".rk-body .node"));
            if (act.dataset.act=="tree") opt.jump(x.id);
            if (act.dataset.act=="copy") copyRoute(act, x);
            return;
        }
        const main = e.target.closest(".rk-main");
        if (!main) return;
        const open = !R.open.has(sol);
        main.setAttribute("aria-expanded", ""+open);
        if (open) { R.open.add(sol); body(li, x); }
        else { R.open.delete(sol); li.querySelector(".rk-body").hidden = true; }
    });
    return R;
}
async function copyRoute(b, x) {
    try { await navigator.clipboard.writeText(`${starScramble}\n\n${x.text()}`); b.textContent = "コピーしました"; } catch (err) { b.textContent = "コピー失敗"; }
    setTimeout(() => { b.textContent = "コピー"; }, 1500);
}
const edhRank = makeRank("edh", "ranking", "rank_", {match: x => edhMatch(x), starOnly: () => edhStar, jump: id => treeJump(id)});
const xdrRank = makeRank("xdr", "xranking", "xrank_", {match: x => xdrMatch(x), starOnly: () => xdrStar, jump: id => xtreeJump(id), after: () => xdrBestRender()});

// ===== non-EDH の「最短の解」: 同じ手数の解をすべて並べる =====
const elXSol = document.getElementById("xsolution");
let xsolOpen = null;          // 内訳を開いている解(null: まだ触っていない → 1つだけなら前の開閉のまま、複数なら全部閉じて並べる)
function bestOpenPref() {
    try { return localStorage.getItem("dr_finder_best_open")!="0"; } catch (e) { return true; }
}
function xdrBestItems() {
    const g = xdrRank.groups();
    const m = Math.min(...g.map(y => y.x.num));
    return g.filter(y => y.x.num==m).sort((a, b) => a.x.dr-b.x.dr).map(y => y.x);
}
let xsolKey = "";
function xdrBestRender() {
    const its = xdrBestItems();
    elXSol.style.display = its.length>0 ? "" : "none";
    const key = its.map(x => x.id+":"+x.sol).join("|");
    if (key==xsolKey) return;
    xsolKey = key;
    if (its.length==0) { elXSol.textContent = ""; return; }
    const isOpen = (x, i) => xsolOpen ? xsolOpen.has(x.sol) : (its.length==1 && bestOpenPref());
    // 複数あるときは手数を見出しに1回だけ出す
    const many = its.length>1;
    elXSol.classList.toggle("is-many", many);
    elXSol.innerHTML = `<div class="xsol-head"><span class="label">最短の解</span>${many ? `<span class="xsol-num">${its[0].num}</span><span class="label">${its.length}通り</span>` : ""}</div>
        <ol>${its.map((x, i) => `<li class="xsol-item ${isOpen(x, i) ? "is-open" : ""}" data-i="${i}">
            <div class="xsol-bar"><span class="xsol-moves">${x.sol}</span>${many ? "" : `<span class="xsol-num">${x.num}</span>`}
                <span class="xsol-foot">${x.badge}<span class="xsol-sub">${x.axis} · ${x.subset} · DR ${x.dr}</span>
                <span class="sol-acts"><button type="button" class="button is-small is-light" data-act="toggle" aria-expanded="${isOpen(x, i)}">${isOpen(x, i) ? "内訳を閉じる" : many ? "内訳" : "内訳を開く"}</button>
                <button type="button" class="button is-small is-light" data-act="copy">コピー</button></span></span></div>
            <div class="xsol-body">${isOpen(x, i) ? x.html() : ""}</div></li>`).join("")}</ol>`;
}
elXSol.addEventListener("click", e => {
    const b = e.target.closest("button[data-act]");
    if (!b) return;
    const its = xdrBestItems(), li = b.closest(".xsol-item"), x = its[+li.dataset.i];
    if (b.dataset.act=="copy") { copyRoute(b, x); return; }
    if (!xsolOpen) xsolOpen = new Set(its.length==1 && bestOpenPref() ? [its[0].sol] : []);
    const on = !xsolOpen.has(x.sol);
    if (on) xsolOpen.add(x.sol); else xsolOpen.delete(x.sol);
    li.classList.toggle("is-open", on);
    b.textContent = on ? "内訳を閉じる" : its.length>1 ? "内訳" : "内訳を開く";
    b.setAttribute("aria-expanded", ""+on);
    if (on) li.querySelector(".xsol-body").innerHTML = x.html();
    if (its.length==1) { try { localStorage.setItem("dr_finder_best_open", on ? "1" : "0"); } catch (err) {} }
});

// ===== non-EDH のツリー: sEO ごとに折りたたむ(EDH と同じ操作)=====
let xtree = new Map();        // sEO の id → {li, n, nXs, best, order}
const elXTreeSort = document.getElementById("xtree_sort"), elXTreeEmpty = document.getElementById("xtree_empty");
function xtreeTools(t) {
    const open = t.li.classList.contains("is-open");
    const label = t.n>0 ? `DR ${t.n}件${t.best<Infinity ? ` · 最短 <b>${t.best}</b>` : ""}` : t.nXs>0 ? `DR-Xs ${t.nXs}件(DR なし)` : "";
    t.li.querySelector(":scope > .eo-tools").innerHTML = label
        ? `<button type="button" class="eo-toggle" aria-expanded="${open}"><span class="tri">▸</span>${label}</button>` : `<span class="eo-nodr">DR なし</span>`;
}
function xtreeAdd(id, li) {
    const box = document.createElement("div");
    box.className = "eo-tools";
    li.insertBefore(box, li.querySelector(":scope > ul"));
    li.dataset.eoId = id;
    li.classList.add("no-dr");
    const t = {li, n: 0, nXs: 0, best: Infinity, order: xtree.size};
    xtree.set(""+id, t);
    xtreeTools(t);
}
function xtreeCount(id, num) {
    const t = xtree.get(""+id);
    if (num===undefined) t.nXs++;
    else {
        t.n++;
        t.li.classList.remove("no-dr");
        if (num!==null && num<t.best) t.best = num;
    }
    xtreeTools(t);
}
function xtreeHideEmpty(on) {
    elXDRList.classList.toggle("hide-empty", on);
    const n = [...xtree.values()].filter(t => t.n==0).length;
    elXTreeEmpty.style.display = n>0 ? "" : "none";
    elXTreeEmpty.textContent = on ? `DR のない sEO も表示(${n})` : `DR のない sEO を隠す(${n})`;
}
function xtreeOpen(li, on) {
    if (on && li.classList.contains("no-dr")) xtreeHideEmpty(false);
    li.classList.toggle("is-open", on);
    xtreeTools(xtree.get(li.dataset.eoId));
}
function xtreeSortNow() {
    const ts = [...xtree.values()];
    if (elXTreeSort.value=="best") ts.sort((a, b) => a.best==b.best ? a.order-b.order : a.best-b.best);
    for (const t of ts) elXDRList.appendChild(t.li);
}
function xtreeJump(id) {
    const li = elXDRList.querySelector(`li.xdr-route[data-rid="${id}"]`);
    if (!li) return;
    if (li.style.display=="none") { xdrFilter = "all"; xdrSubset = ""; xdrApplyFilter(); xdrRenderFilters(); }
    xtreeOpen(li.closest("li.eo-item"), true);
    flashTo(li);
}
elXTreeSort.addEventListener("change", xtreeSortNow);
elXTreeEmpty.addEventListener("click", () => xtreeHideEmpty(!elXDRList.classList.contains("hide-empty")));
document.getElementById("xtree_open").addEventListener("click", () => { for (const t of xtree.values()) if (t.n>0) xtreeOpen(t.li, true); });
document.getElementById("xtree_close").addEventListener("click", () => { for (const t of xtree.values()) xtreeOpen(t.li, false); });
elXDRList.addEventListener("click", e => {
    if (!e.target.closest(".eo-toggle")) return;
    const li = e.target.closest("li.eo-item");
    xtreeOpen(li, !li.classList.contains("is-open"));
});

// ===== ルートのツリー: EO ごとに折りたたむ =====
let treeEO = new Map();       // EO の id → {li, name, n, best, order}
const elTreeSort = document.getElementById("tree_sort");
function treeAddEO(eo, li, name) {
    treeEO.set(eo.id, {li, name, n: 0, best: Infinity, order: treeEO.size, equiv: null});
    li.classList.add("no-dr");
    treeTools(eo.id);
}
function treeTools(id) {
    const t = treeEO.get(id);
    if (!t) return;
    const box = t.li.querySelector(":scope > .eo-tools");
    const open = t.li.classList.contains("is-open");
    let h = t.n>0
        ? `<button type="button" class="eo-toggle" aria-expanded="${open}"><span class="tri">▸</span>DR ${t.n}件${t.best<Infinity ? ` · 最短 <b>${t.best}</b>` : ""}</button>`
        : `<span class="eo-nodr">DR なし</span>`;
    const q = t.equiv;
    const nEq = q ? q.htr.length+Object.values(q.dr).reduce((a, x) => a+x.length, 0) : 0;
    if (nEq>0) h += `<button type="button" class="eo-eqbtn" aria-expanded="${!!t.eqOpen}" title="NISS で反対側に移ったあとの配置が同じになる EO">等価EO ${q.htr.length ? `HTR ${q.htr.length}` : ""}${q.htr.length && nEq>q.htr.length ? " / " : ""}${nEq>q.htr.length ? `DR ${nEq-q.htr.length}` : ""}</button>`;
    if (t.eqOpen && nEq>0) {
        const list = ids => ids.filter(i => treeEO.has(i)).map(i => `<button type="button" class="eo-eq" data-id="${i}">${treeEO.get(i).name}</button>`).join("");
        h += `<div class="eo-eqlist">${q.htr.length ? `<p><b>HTR 的に等価</b>(DRM・ARM もスイッチ後の配置も同じ)</p><div>${list(q.htr)}</div>` : ""}${
            Object.entries(q.dr).map(([a, ids]) => `<p><b>${a} 軸 DR 的に等価</b>(${a} 軸の DRM とスイッチ後の配置が同じ)</p><div>${list(ids)}</div>`).join("")}</div>`;
    }
    box.innerHTML = h;
}
function treeAddDR(dr) {
    const t = treeEO.get(dr.rzp.eo.id);
    if (!t) return;
    t.n++;
    t.li.classList.remove("no-dr");
    treeTools(dr.rzp.eo.id);
}
// DR が見つからなかった EO は、最初は隠しておく
const elTreeEmpty = document.getElementById("tree_empty");
function treeHideEmpty(on) {
    elDRs.classList.toggle("hide-empty", on);
    const n = [...treeEO.values()].filter(t => t.n==0).length;
    elTreeEmpty.style.display = n>0 ? "" : "none";
    elTreeEmpty.textContent = on ? `DR のない EO も表示(${n})` : `DR のない EO を隠す(${n})`;
}
elTreeEmpty.addEventListener("click", () => treeHideEmpty(!elDRs.classList.contains("hide-empty")));
function treeSetBest(id, num) {
    const t = treeEO.get(id);
    if (!t || num>=t.best) return;
    t.best = num;
    treeTools(id);
}
function treeSetEquiv(equiv) {
    for (const [id, q] of Object.entries(equiv)) {
        const t = treeEO.get(id);
        if (!t) continue;
        // HTR 的に等価なものは DR 的にも等価なので、DR の方には重ねて出さない
        const dr = {};
        for (const [a, ids] of Object.entries(q.dr)) {
            const r = ids.filter(i => !q.htr.includes(i) && treeEO.has(i));
            if (r.length) dr[a] = r;
        }
        t.equiv = {htr: q.htr.filter(i => treeEO.has(i)), dr};
        treeTools(id);
    }
}
function treeOpen(li, on) {
    if (on && li.classList.contains("no-dr")) treeHideEmpty(false);
    li.classList.toggle("is-open", on);
    treeTools(li.dataset.eoId);
}
function treeSortNow() {
    const by = {best: (a, b) => a.best-b.best || a.order-b.order, order: (a, b) => a.order-b.order}[elTreeSort.value];
    // Infinity 同士の引き算(NaN)は順番のままにする
    const ts = [...treeEO.values()].sort((a, b) => (a.best==b.best ? a.order-b.order : by(a, b)));
    for (const t of (elTreeSort.value=="order" ? [...treeEO.values()] : ts)) elDRs.appendChild(t.li);
}
elTreeSort.addEventListener("change", treeSortNow);
document.getElementById("tree_open").addEventListener("click", () => { for (const t of treeEO.values()) if (t.n>0) treeOpen(t.li, true); });
document.getElementById("tree_close").addEventListener("click", () => { for (const t of treeEO.values()) treeOpen(t.li, false); });
elDRs.addEventListener("click", e => {
    const li = e.target.closest("li.eo-item");
    if (!li) return;
    if (e.target.closest(".eo-toggle")) treeOpen(li, !li.classList.contains("is-open"));
    if (e.target.closest(".eo-eqbtn")) {
        const t = treeEO.get(li.dataset.eoId);
        t.eqOpen = !t.eqOpen;
        treeTools(li.dataset.eoId);
    }
    const eq = e.target.closest(".eo-eq");
    if (eq) {
        const x = treeEO.get(eq.dataset.id).li;
        if (x.classList.contains("no-dr")) treeHideEmpty(false);
        flashTo(x);
    }
});
function flashTo(el) {
    el.scrollIntoView({behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "center"});
    el.classList.remove("jump-hit");
    void el.offsetWidth;
    el.classList.add("jump-hit");
    setTimeout(() => el.classList.remove("jump-hit"), 1600);
}
function treeJump(drId) {
    const ul = document.getElementById("dr_"+drId);
    if (!ul) return;
    if (!ul.closest("li.eo-item")) {
        const eoUl = ul.closest("#eo_hidden_container > ul");
        if (eoUl && eoUl.showEO) eoUl.showEO();
    }
    const eoLi = ul.closest("li.eo-item");
    if (eoLi) treeOpen(eoLi, true);
    for (let e = ul.parentElement; e && e!=elDRs; e = e.parentElement) if (e.tagName=="DETAILS") e.open = true;
    flashTo(ul.closest("li.dr-item"));
}

// ===== EO の数(軸 × normal / inverse / NISS × 手数)=====
let statsEO = {};
let statsTimer = 0;
function statsAddEO(eo) {
    const side = eo.normal.length>0 && eo.inverse.length>0 ? "NISS" : eo.normal.length>0 ? "normal" : "inverse";
    const k = eo.axis+"|"+side;
    (statsEO[k] = statsEO[k] || {})[eo.moves] = (statsEO[k][eo.moves] || 0)+1;
    if (!statsTimer) statsTimer = setTimeout(statsRender, 200);
}
function statsRender() {
    clearTimeout(statsTimer);
    statsTimer = 0;
    const lens = [...new Set(Object.values(statsEO).flatMap(x => Object.keys(x).map(Number)))].sort((a, b) => a-b);
    const cell = (a, s) => lens.map(l => { const n = (statsEO[a+"|"+s] || {})[l] || 0; return `<td class="${n ? "" : "z"}">${n}</td>`; }).join("");
    document.getElementById("eo_table").innerHTML = lens.length==0 ? "" :
        `<table><thead><tr><th rowspan="2">軸</th>${["normal", "inverse", "NISS"].map(s => `<th colspan="${lens.length}">${s}</th>`).join("")}</tr>
        <tr>${[0, 1, 2].map(() => lens.map(l => `<th>${l}手</th>`).join("")).join("")}</tr></thead>
        <tbody>${["F/B", "R/L", "U/D"].map(a => `<tr><th>${a}</th>${["normal", "inverse", "NISS"].map(s => cell(a, s)).join("")}</tr>`).join("")}</tbody></table>`;
    const num = id => document.getElementById(id).textContent || "0";
    document.getElementById("stats_line").textContent = `EO ${num("eo_number_num")} · RZP ${num("rzp_number_num")} · DR ${num("dr_number_num")}`;
}

function resultsReset(scr) {
    loadStars(scr);
    edhRank.reset();
    treeEO = new Map();
    elDRs.classList.remove("hide-empty");
    document.getElementById("edh_none").style.display = "none";
    elTreeEmpty.style.display = "none";
    statsEO = {};
    for (const id of ["eo_number_num", "rzp_number_num", "dr_number_num"]) document.getElementById(id).textContent = "";
    xdrResultsReset();
    statsRender();
    document.getElementById("stats_card").style.display = "";
}
function resultsEnd() {
    edhRank.render();
    xdrResultsEnd();
    statsRender();
    edhRenderFilters();
    treeSortNow();
    treeHideEmpty([...treeEO.values()].some(t => t.n>0));
    if (edhRank.statusText().includes("探索中")) edhRank.status("");
}
{
    // Best solution の内訳の開閉
    const b = document.getElementById("solution_toggle");
    const set = on => {
        document.getElementById("solution").classList.toggle("is-folded", !on);
        b.textContent = on ? "内訳を閉じる" : "内訳を開く";
        b.setAttribute("aria-expanded", ""+on);
    };
    let on = true;
    try { on = localStorage.getItem("dr_finder_best_open")!="0"; } catch (e) {}
    set(on);
    b.addEventListener("click", () => {
        on = !on;
        set(on);
        try { localStorage.setItem("dr_finder_best_open", on ? "1" : "0"); } catch (e) {}
    });
}
// スマホ: Start を押したら結果の先頭へ
elStart.addEventListener("click", () => {
    if (elInput.value.trim() && window.matchMedia("(max-width: 1023px)").matches) {
        elInput.blur();
        document.querySelector(".result-tabs").parentElement.scrollIntoView({block: "start"});
    }
});
// 共有リンク(自分のサイトに置いたときだけ): #s=スクランブル
{
    const b = document.getElementById("share");
    if (/github\.io$|^localhost$/.test(location.hostname)) b.style.display = "";
    b.addEventListener("click", async () => {
        const url = location.href.replace(/#.*$/, "")+"#s="+encodeURIComponent(elInput.value.trim());
        try { await navigator.clipboard.writeText(url); b.textContent = "リンクをコピーしました"; } catch (e) { b.textContent = "コピー失敗"; }
        setTimeout(() => { b.textContent = "共有リンク"; }, 1500);
    });
}
edhApplyFilter();

// ===== スマホ: スクランブルを画面上部に固定表示 =====
//  スクランブル欄(入力欄)が画面から外れたら、上部に1行で出す。長いときは文字を小さくして1行に収める。
const elScrSticky = document.getElementById("scr_sticky");
const elScrStickyText = document.getElementById("scr_sticky_text");
const elParsedScramble = document.getElementById("scramble");
const mqPhone = window.matchMedia("(max-width: 1023px)");
let scrInputVisible = true;
function stickyScrambleText() {
    const t = (elParsedScramble && elParsedScramble.textContent.trim()) || elInput.value.replace(/\/\/.*$/gm, "").replace(/\s+/g, " ").trim();
    return t;
}
function fitStickyText() {
    // 1行に収まるまで文字を小さくする(9px まで。それでも長ければ末尾を省略)
    let size = 15;
    elScrStickyText.style.fontSize = size+"px";
    while (size>9 && elScrStickyText.scrollWidth>elScrStickyText.clientWidth) {
        size -= 0.5;
        elScrStickyText.style.fontSize = size+"px";
    }
}
function updateStickyScramble() {
    const text = stickyScrambleText();
    const show = mqPhone.matches && !scrInputVisible && text!="";
    elScrSticky.hidden = !show;
    document.body.classList.toggle("scr-sticky-on", show);
    if (show) {
        if (elScrStickyText.textContent!=text) elScrStickyText.textContent = text;
        fitStickyText();
        // 上に固定している結果のタブを、このバーの下にずらす
        document.body.style.setProperty("--scr-h", elScrSticky.offsetHeight+"px");
    }
}
if ("IntersectionObserver" in window) {
    new IntersectionObserver(entries => {
        scrInputVisible = entries[entries.length-1].isIntersecting;
        updateStickyScramble();
    }, {threshold: 0}).observe(elInput);
}
mqPhone.addEventListener("change", updateStickyScramble);
window.addEventListener("resize", () => { if (!elScrSticky.hidden) fitStickyText(); });
elInput.addEventListener("input", updateStickyScramble);
const goToScramble = () => {
    elInput.scrollIntoView({behavior: "smooth", block: "center"});
};
elScrSticky.addEventListener("click", goToScramble);
elScrSticky.addEventListener("keydown", e => { if (e.key=="Enter" || e.key==" ") { e.preventDefault(); goToScramble(); } });

// 表示切り替えのチップをタブのすぐ下に固定するため、タブの高さを CSS に渡す
(() => {
    const tabs = document.querySelector(".result-tabs");
    if (!tabs) return;
    const set = () => document.documentElement.style.setProperty("--tabs-h", (tabs.offsetHeight-6)+"px");
    set();
    if ("ResizeObserver" in window) new ResizeObserver(set).observe(tabs);
    window.addEventListener("resize", set);
})();


// ===== 3D 再生ツール =====
//  ルートの行(.node)をタップすると、その行までの手順を当てた状態から、その行の手をアニメーションで再生する。
//  inverse の行は逆スクランブル側(normal の手の逆 → スクランブルの逆 → それまでの inverse の手)で再生する。
var PLAYER_SCRAMBLE = [];
const Player = (() => {
    const el = id => document.getElementById(id);
    const modal = el("player_modal"), scene = el("player_scene"), cubeEl = el("player_cube");
    const elComment = el("player_comment");
    const elRows = el("player_rows"), elMoves = el("player_moves"), elSide = el("player_side"), elCount = el("player_count");
    const elPlay = el("player_play"), elTitle = el("player_title"), elSpeed = el("player_speed"), elScrub = el("player_scrub");
    if (!modal) return null;

    // ---- 手の定義(論理座標: X=R, Y=U, Z=F の右手系) ----
    const AX = {R: [1, 0, 0], L: [-1, 0, 0], U: [0, 1, 0], D: [0, -1, 0], F: [0, 0, 1], B: [0, 0, -1]};
    const BASE = {
        R: ["R", [1]], L: ["L", [-1]], U: ["U", [1]], D: ["D", [-1]], F: ["F", [1]], B: ["B", [-1]],
        M: ["L", [0]], E: ["D", [0]], S: ["F", [0]],
        x: ["R", [-1, 0, 1]], y: ["U", [-1, 0, 1]], z: ["F", [-1, 0, 1]],
        r: ["R", [0, 1]], l: ["L", [-1, 0]], u: ["U", [0, 1]], d: ["D", [-1, 0]], f: ["F", [0, 1]], b: ["B", [-1, 0]],
    };
    const parseMove = tok => {
        const m = tok.match(/^([URFDLBMESxyz]w?|[urfdlb])(2'?|'|)$/);
        if (!m) return null;
        let f = m[1];
        if (f.length==2) f = f[0].toLowerCase();
        const [face, layers] = BASE[f];
        const k = m[2]=="'" ? -1 : m[2].startsWith("2") ? 2 : 1;
        const a = AX[face];
        return {tok, axis: a, idx: a.findIndex(v => v!=0), layers, k};
    };
    const tokens = text => {
        const out = [];
        // 括弧の中は inverse
        const re = /\(([^)]*)\)|([^()]+)/g;
        let mm;
        while ((mm = re.exec(text))) {
            const inv = mm[1]!==undefined;
            for (const t of (inv ? mm[1] : mm[2]).split(/\s+/)) {
                const p = parseMove(t.replace(/[*%#&@!]/g, ""));
                if (p) out.push({...p, inv});
            }
        }
        return out;
    };
    const invMove = m => {
        const base = m.tok.replace(/(2'?|')$/, "");
        return {...m, k: m.k==2 ? 2 : -m.k, tok: base+(m.k==2 ? "2" : m.k==1 ? "'" : "")};
    };

    // ---- 回転行列 ----
    const rotM = (a, deg) => {
        const t = deg*Math.PI/180, c = Math.cos(t), s = Math.sin(t), C = 1-c;
        const [x, y, z] = a;
        return [
            [c+x*x*C, x*y*C-z*s, x*z*C+y*s],
            [y*x*C+z*s, c+y*y*C, y*z*C-x*s],
            [z*x*C-y*s, z*y*C+x*s, c+z*z*C],
        ];
    };
    const mul = (A, B) => A.map((r, i) => [0, 1, 2].map(j => r[0]*B[0][j]+r[1]*B[1][j]+r[2]*B[2][j]));
    const mulV = (A, v) => A.map(r => r[0]*v[0]+r[1]*v[1]+r[2]*v[2]);
    const roundM = A => A.map(r => r.map(v => Math.round(v)));
    const I3 = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];

    // ---- キューブの状態(26個のキューブ) ----
    const COLORS = {R: "#d62d20", L: "#ff8a1f", U: "#ffffff", D: "#ffd500", F: "#009b48", B: "#0046ad"};
    const NORMALS = [["R", [1, 0, 0]], ["L", [-1, 0, 0]], ["U", [0, 1, 0]], ["D", [0, -1, 0]], ["F", [0, 0, 1]], ["B", [0, 0, -1]]];
    let cubies = [];
    let S = 54;
    const build = () => {
        cubeEl.innerHTML = "";
        cubies = [];
        for (let x=-1; x<=1; x++) for (let y=-1; y<=1; y++) for (let z=-1; z<=1; z++) {
            if (!x && !y && !z) continue;
            const d = document.createElement("div");
            d.className = "pl-cubie";
            const p0 = [x, y, z];
            for (const [name, n] of NORMALS) {
                const f = document.createElement("div");
                f.className = "pl-face";
                f.dataset.n = name;
                const on = n.some((v, i) => v!=0 && v==p0[i]);
                if (on) {
                    const st = document.createElement("i");
                    st.style.background = COLORS[name];
                    f.appendChild(st);
                    // 見えない面の手がかり: 面の外側に浮かせたステッカー(内側を向いていて、その面が裏に回った時だけ見える)
                    const h = document.createElement("div");
                    h.className = "pl-hint";
                    h.dataset.n = name;
                    const hi = document.createElement("i");
                    hi.style.background = COLORS[name];
                    h.appendChild(hi);
                    d.appendChild(h);
                }
                d.appendChild(f);
            }
            cubeEl.appendChild(d);
            cubies.push({el: d, p: p0.slice(), O: I3.map(r => r.slice())});
        }
        // 面の文字(ドラッグ中だけ見える)
        for (const [name] of NORMALS) {
            const lb = document.createElement("div");
            lb.className = "pl-label";
            lb.dataset.n = name;
            lb.textContent = name;
            cubeEl.appendChild(lb);
        }
        layout();
    };
    // 面の向き(CSS 座標: x 右, y 下, z 手前)
    const HINT_DIST = 2.2;
    const FACE_T = {R: "rotateY(90deg)", L: "rotateY(-90deg)", U: "rotateX(90deg)", D: "rotateX(-90deg)", F: "", B: "rotateY(180deg)"};
    const layout = () => {
        const w = scene.clientWidth || 300, h = scene.clientHeight || 300;
        S = Math.max(18, Math.min(46, Math.floor(Math.min(w, h)/8.2)));
        // 遠近は弱め(キューブの幅の約6倍の距離から見る)。平行投影だと奥が太く見え、強いと手前がゆがむ。
        scene.style.perspective = (S*18)+"px";
        const HD = HINT_DIST*S;
        for (const c of cubies) {
            for (const f of c.el.children) {
                f.style.width = f.style.height = S+"px";
                f.style.left = f.style.top = (-S/2)+"px";
                f.style.transform = f.classList.contains("pl-hint")
                    ? `${FACE_T[f.dataset.n]} translateZ(${S/2+HD}px) rotateY(180deg)`
                    : `${FACE_T[f.dataset.n]} translateZ(${S/2}px)`;
            }
        }
        for (const lb of cubeEl.querySelectorAll(".pl-label")) {
            lb.style.width = lb.style.height = (3*S)+"px";
            lb.style.left = lb.style.top = (-1.5*S)+"px";
            lb.style.fontSize = (1.9*S)+"px";
            lb.style.transform = `${FACE_T[lb.dataset.n]} translateZ(${1.5*S+2}px)`;
        }
        render();
    };
    // 論理座標 → CSS(y を反転)
    const css = (R, t) => {
        const m = [
            [R[0][0], -R[0][1], R[0][2]],
            [-R[1][0], R[1][1], -R[1][2]],
            [R[2][0], -R[2][1], R[2][2]],
        ];
        const v = [t[0], -t[1], t[2]];
        return `matrix3d(${m[0][0]},${m[1][0]},${m[2][0]},0,${m[0][1]},${m[1][1]},${m[2][1]},0,${m[0][2]},${m[1][2]},${m[2][2]},0,${v[0]},${v[1]},${v[2]},1)`;
    };
    const cubieT = (c, A = null) => {
        const R = A ? mul(A, c.O) : c.O;
        const p = A ? mulV(A, c.p) : c.p;
        return css(R, p.map(v => v*S));
    };
    const render = () => { for (const c of cubies) c.el.style.transform = cubieT(c); };
    const inLayer = (c, m) => m.layers.includes(c.p[m.idx]);
    const applyNow = m => {
        const A = roundM(rotM(m.axis, -90*m.k));
        for (const c of cubies) {
            if (!inLayer(c, m)) continue;
            c.p = mulV(A, c.p).map(Math.round);
            c.O = roundM(mul(A, c.O));
        }
    };

    // ---- 視点 ----
    const VIEW0 = {x: -30, y: -35};
    let view = {...VIEW0};
    const setView = () => { cubeEl.style.transform = `rotateX(${view.x}deg) rotateY(${view.y}deg)`; };
    {
        let drag = null;
        scene.addEventListener("pointerdown", e => {
            drag = {x: e.clientX, y: e.clientY, vx: view.x, vy: view.y, id: e.pointerId};
            scene.setPointerCapture(e.pointerId);
            scene.classList.add("dragging");
        });
        scene.addEventListener("pointermove", e => {
            if (!drag || e.pointerId!=drag.id) return;
            view.y = drag.vy+(e.clientX-drag.x)*0.5;
            view.x = Math.max(-89, Math.min(89, drag.vx-(e.clientY-drag.y)*0.5));
            setView();
        });
        const end = e => {
            if (!drag || (e && e.pointerId!=drag.id)) return;
            drag = null;
            scene.classList.remove("dragging");
        };
        scene.addEventListener("pointerup", end);
        scene.addEventListener("pointercancel", end);
        scene.addEventListener("lostpointercapture", end);
    }

    // ---- 行と再生 ----
    let rows = [], cur = 0, pos = 0, playing = false, anim = null;
    const speed = () => +elSpeed.value || 1;
    const rowStart = i => {
        const r = rows[i];
        const nor = [], inv = [];
        if (!r.standalone) {
            for (let j=0; j<i; j++) {
                if (rows[j].standalone) continue;
                (rows[j].inv ? inv : nor).push(...rows[j].moves);
            }
        }
        const scr = PLAYER_SCRAMBLE.map(parseMove).filter(Boolean);
        let seq;
        if (r.inv) seq = [...nor.slice().reverse().map(invMove), ...scr.slice().reverse().map(invMove), ...inv];
        else seq = [...inv.slice().reverse().map(invMove), ...scr, ...nor];
        return seq;
    };
    const showRow = () => {
        build();
        for (const m of rowStart(cur)) applyNow(m);
        for (let j=0; j<pos; j++) applyNow(rows[cur].moves[j]);
        render();
        updateUI();
    };
    const updateUI = () => {
        const r = rows[cur];
        [...elRows.children].forEach((b, i) => b.classList.toggle("is-cur", i==cur));
        elSide.textContent = r.standalone ? "スクランブルから" : r.inv ? "inverse(逆スクランブル側)" : "normal";
        elSide.classList.toggle("is-inv", !!r.inv);
        elComment.innerHTML = r.comment || "";
        elComment.hidden = !r.comment;
        elCount.textContent = `${pos} / ${r.moves.length} 手`+(r.label=="LS" || r.label=="Skeleton" ? " · スケルトン(スライスはインサート前。そろった形は Solution で)" : "");
        elMoves.innerHTML = r.moves.length
            ? r.moves.map((m, j) => `<span class="${j<pos ? "done" : j==pos && playing ? "now" : ""}">${m.tok}</span>`).join(" ")
            : `<span class="done">(手なし)</span>`;
        elPlay.innerHTML = playing
            ? `<svg viewBox="0 0 24 24"><path d="M6 4.5h4.2v15H6zM13.8 4.5H18v15h-4.2z"/></svg>`
            : `<svg viewBox="0 0 24 24"><path d="M7 4.5v15L19.5 12z"/></svg>`;
        elVar.hidden = !varData();
        elPlay.setAttribute("aria-label", playing ? "一時停止" : "再生");
        elScrub.max = r.moves.length;
        elScrub.value = pos;
        elScrub.disabled = r.moves.length==0;
        el("player_first").disabled = pos==0 && cur==0;
        el("player_prev").disabled = pos==0 && cur==0;
        el("player_next").disabled = pos>=r.moves.length && cur+1>=rows.length;
        el("player_last").disabled = pos>=r.moves.length && cur+1>=rows.length;
    };
    const finishAnim = () => {
        if (!anim) return;
        cancelAnimationFrame(anim.raf);
        applyNow(anim.m);
        render();
        anim = null;
    };
    const animate = (m, done) => {
        finishAnim();
        const dur = (m.k==2 ? 420 : 300)/speed();
        const t0 = performance.now();
        const sel = cubies.filter(c => inLayer(c, m));
        anim = {m, raf: 0};
        const step = now => {
            const t = Math.min(1, (now-t0)/dur);
            const e = t<.5 ? 2*t*t : 1-Math.pow(-2*t+2, 2)/2;
            const A = rotM(m.axis, -90*m.k*e);
            for (const c of sel) c.el.style.transform = cubieT(c, A);
            if (t<1) {
                anim.raf = requestAnimationFrame(step);
            } else {
                anim = null;
                applyNow(m);
                render();
                if (done) done();
            }
        };
        anim.raf = requestAnimationFrame(step);
    };
    const forward = (cont = false) => {
        const r = rows[cur];
        if (pos>=r.moves.length) {
            playing = false;
            if (!cont && cur+1<rows.length) {
                cur++;
                pos = 0;
                showRow();
            }
            updateUI();
            return;
        }
        const m = r.moves[pos];
        pos++;
        updateUI();
        animate(m, () => {
            if (playing) {
                if (pos<rows[cur].moves.length) setTimeout(() => { if (playing) forward(true); }, 60/speed());
                else { playing = false; updateUI(); }
            }
        });
    };
    const backward = () => {
        playing = false;
        if (anim) finishAnim();
        if (pos==0) {
            if (cur>0) {
                cur--;
                pos = rows[cur].moves.length;
                showRow();
            }
            return;
        }
        pos--;
        updateUI();
        animate(invMove(rows[cur].moves[pos]));
    };
    el("player_next").addEventListener("click", () => { playing = false; if (anim) finishAnim(); forward(); });
    el("player_prev").addEventListener("click", backward);
    // 最初へ: この行の最初(すでに最初なら前の行の最初)。最後へ: この行の最後(すでに最後なら次の行の最後)。
    el("player_first").addEventListener("click", () => {
        playing = false;
        finishAnim();
        if (pos==0 && cur>0) cur--;
        pos = 0;
        showRow();
    });
    el("player_last").addEventListener("click", () => {
        playing = false;
        finishAnim();
        if (pos>=rows[cur].moves.length && cur+1<rows.length) cur++;
        pos = rows[cur].moves.length;
        showRow();
    });
    elScrub.addEventListener("input", () => {
        playing = false;
        finishAnim();
        pos = Math.max(0, Math.min(rows[cur].moves.length, +elScrub.value));
        showRow();
    });
    elPlay.addEventListener("click", () => {
        if (playing) { playing = false; updateUI(); return; }
        if (anim) finishAnim();
        if (pos>=rows[cur].moves.length) { pos = 0; showRow(); }
        playing = true;
        forward(true);
    });
    el("player_view_reset").addEventListener("click", () => { view = {...VIEW0}; setView(); });
    const close = () => { playing = false; finishAnim(); modal.hidden = true; };
    el("player_close").addEventListener("click", close);
    modal.addEventListener("click", e => { if (e.target==modal) close(); });
    document.addEventListener("keydown", e => {
        if (modal.hidden) return;
        if (e.key=="Escape") close();
        else if (e.key=="ArrowRight") el("player_next").click();
        else if (e.key=="ArrowLeft") el("player_prev").click();
        else if (e.key==" ") { e.preventDefault(); elPlay.click(); }
    });
    window.addEventListener("resize", () => { if (!modal.hidden) layout(); });

    // ---- タップした行から、ルートの行の並びを作る ----
    const kindOf = n => (n.querySelector(":scope > .node-main > .kind") || {textContent: ""}).textContent.trim();
    const movesOf = n => {
        const mv = n.querySelector(":scope > .node-main > .mv");
        return mv && !mv.classList.contains("mv-empty") ? mv.textContent : "";
    };
    const noLiBetween = (n, top) => {
        for (let e = n.parentElement; e && e!=top; e = e.parentElement) if (e.tagName=="LI") return false;
        return true;
    };
    // 行のコメント(種類・手数・タグ・補足の行)
    const commentOf = n => {
        const kind = kindOf(n);
        const cnt = n.querySelector(":scope > .node-main > .cnt");
        let h = `<div class="pl-cm-head">// ${kind}${cnt ? ` (${cnt.textContent})` : ""}`;
        for (const t of n.querySelectorAll(":scope > .node-main > .tag, :scope > .node-main > span:not(.mv):not(.kind):not(.cnt)")) h += " "+t.outerHTML;
        h += `</div>`;
        for (const c of n.children) {
            if (c.classList.contains("node-main")) continue;
            h += c.outerHTML;
        }
        return h;
    };
    const collect = tapped => {
        const root = tapped.closest(".tab-panel, #result, main") || document.body;
        const all = [...root.querySelectorAll(".node")];
        const k = all.indexOf(tapped);
        const box = tapped.parentElement;
        const before = all.slice(0, k).filter(n => n.parentElement && n.parentElement.contains(tapped));
        const after = all.slice(k+1).filter(n => box.contains(n) && noLiBetween(n, box));
        const nodes = [...before, tapped, ...after];
        const out = [];
        for (const n of nodes) {
            const kind = kindOf(n) || "step";
            const ts = tokens(movesOf(n));
            const inv = ts.filter(t => t.inv), nor = ts.filter(t => !t.inv);
            const tap = n==tapped;
            const comment = commentOf(n);
            // 手がない行: inverse 側の段なら inverse の盤面で見せる
            if (!ts.length && (n.dataset.side || n.parentElement.dataset.side)=="inverse") {
                out.push({label: kind, inv: true, moves: [], tap, comment, text: ""});
                continue;
            }
            if (inv.length) out.push({label: kind, inv: true, moves: inv, tap, comment, text: inv.map(m => m.tok).join(" ")});
            if (nor.length || !inv.length) out.push({label: kind, inv: false, moves: nor, tap: tap && !inv.length, comment, text: nor.map(m => m.tok).join(" ")});
        }
        // 解(Solution)はスクランブルから通しで再生する
        let sol = null;
        for (const n of nodes) {
            for (const sk of n.querySelectorAll(".skeleton")) {
                const lb = sk.querySelector(".sk-label");
                if (lb && /^Solution/.test(lb.textContent)) sol = sk.textContent.slice(lb.textContent.length);
            }
        }
        if (!sol) {
            const li = tapped.closest("li.xdr-route");
            const xs = li && li.querySelector(".xdr-solution");
            if (xs) sol = xs.textContent.replace(/^[^:：]*[:：]/, "").replace(/\(\d+\)\s*$/, "");
        }
        if (!sol && tapped.closest("#solution, .best-solution")) {
            const sm = document.getElementById("solution_moves");
            if (sm) sol = sm.textContent;
        }
        if (sol) {
            const ms = tokens(sol).filter(t => !t.inv);
            if (ms.length) out.push({label: "Solution", inv: false, standalone: true, moves: ms, text: ms.map(m => m.tok).join(" "),
                comment: `<div class="pl-cm-head">// Solution (${ms.length})</div><div class="node-meta"><span>スクランブルから解の最後まで</span></div>`});
        }
        // タップした行(inverse と normal があるなら inverse を先に)
        let start = out.findIndex(r => r.tap);
        if (start<0) start = 0;
        return {rows: out, start};
    };
    const open = tapped => {
        const {rows: rs, start} = collect(tapped);
        if (!rs.length) return;
        rows = rs;
        cur = start;
        pos = 0;
        playing = false;
        elTitle.textContent = `${rows[cur].label}${rows[cur].inv ? " (inverse)" : ""}${rows[cur].text ? ": "+rows[cur].text : ""}`;
        elRows.innerHTML = "";
        rows.forEach((r, i) => {
            const b = document.createElement("button");
            b.type = "button";
            b.className = "pl-row"+(r.inv ? " is-inv" : "");
            b.textContent = `${r.label}${r.inv ? " (inv)" : ""} · ${r.moves.length}`;
            b.title = r.text || "(手なし)";
            b.addEventListener("click", () => { playing = false; finishAnim(); cur = i; pos = 0; showRow(); });
            elRows.appendChild(b);
        });
        modal.hidden = false;
        view = {...VIEW0};
        setView();
        showRow();
        layout();
    };
    document.addEventListener("click", e => {
        const main = e.target.closest(".node-main");
        if (!main || e.target.closest("button, a, input, select, summary, label")) return;
        if (window.getSelection && String(window.getSelection()).length>0) return;
        const node = main.closest(".node");
        if (!node || node.closest("#player_modal")) return;
        if (!PLAYER_SCRAMBLE.length) return;
        open(node);
    });
    // 確認用: 今の盤面がそろっているか(持ち替えは問わない)
    const solved = () => {
        const faces = {};
        for (const c of cubies) {
            const p0s = c.el.querySelectorAll(".pl-face");
            for (const f of p0s) {
                const st = f.querySelector("i");
                if (!st) continue;
                const n = mulV(c.O, AX[f.dataset.n]);
                const k = n.map(Math.round).join(",");
                const onFace = n.findIndex(v => Math.round(v)!=0);
                if (c.p[onFace]!=Math.round(n[onFace])) return false;
                (faces[k] = faces[k] || new Set()).add(st.style.background);
            }
        }
        return Object.values(faces).every(x => x.size==1);
    };
    // 今の行を「同値変形」に渡す。前後の手は、同じ側のとなりの行から2手まで
    const elVar = el("player_variants");
    const varData = () => {
        const r = rows[cur];
        if (!r || r.standalone || r.moves.length<2) return null;
        const toks = r.moves.map(m => m.tok);
        const axisOf = x => (x.comment.replace(/<[^>]*>/g, " ").match(/U\/D|F\/B|R\/L/) || [])[0];
        let ctx = null;
        for (let i=cur-1; i>=0 && !ctx; i--) if (/^DR/.test(rows[i].label)) ctx = axisOf(rows[i]);
        const axis = Tools.axisOf(toks, ctx);
        if (!axis || !ctx) return null;
        const near = d => {
            for (let i=cur+d; i>=0 && i<rows.length; i+=d) if (!rows[i].standalone && rows[i].inv==r.inv && rows[i].moves.length) {
                const a = rows[i].moves.map(m => m.tok).filter(t => /^[URFDLB]/.test(t));
                return d<0 ? a.slice(-2) : a.slice(0, 2);
            }
            return [];
        };
        return {moves: toks, axis, pre: near(-1), post: near(1)};
    };
    elVar.addEventListener("click", () => { const d = varData(); if (d) { close(); Tools.openVariants(d); } });
    const jump = (i, toEnd) => { playing = false; finishAnim(); cur = i; pos = toEnd ? rows[i].moves.length : 0; showRow(); };
    return {open, tokens, parseMove, _solved: solved, _jump: jump, _rows: () => rows, _cur: () => cur, _varData: varData};
})();

// ===== 道具: 同値変形 / スライスインサート / EO の見逃しチェック =====
const Tools = (() => {
    const el = id => document.getElementById(id);
    const modal = el("tools_modal");
    let helper = null, seq = 0;
    const waiting = new Map();
    const ask = data => new Promise(resolve => {
        if (!helper) {
            helper = new Worker("worker.js?v=20261229b");
            helper.onmessage = e => {
                const d = e.data;
                if (d.type!="tool") return;
                const f = waiting.get(d.seq);
                waiting.delete(d.seq);
                if (f) f(d.result);
            };
            helper.onerror = () => {
                for (const f of waiting.values()) f({error: "worker"});
                waiting.clear();
                helper = null;
            };
        }
        const id = ++seq;
        waiting.set(id, resolve);
        helper.postMessage({...data, seq: id});
    });
    const esc = t => String(t).replace(/[&<>"]/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"}[c]));
    const strip = t => t.replace(/\/\/.*$/gm, " ").replace(/[’‘`´]/g, "'").replace(/2'/g, "2").toUpperCase();
    // "R U (F2 D)" → {normal, inverse, rest}。rest は読めなかった文字
    const parse = text => {
        const t = strip(text), normal = [], inverse = [];
        let depth = 0;
        const rest = t.replace(/([FBRLUD])([2']?)|([()])/g, (all, f, k, b) => {
            if (b) depth = b=="(" ? 1 : 0;
            else (depth ? inverse : normal).push(f+k);
            return " ";
        }).replace(/\s+/g, "");
        return {normal, inverse, rest};
    };
    const rev = a => a.slice().reverse().map(m => m.length==1 ? m+"'" : m[1]=="'" ? m[0] : m);
    const show = x => (x.inverse.length ? `(${x.inverse.join(" ")})` : "")+(x.inverse.length && x.normal.length ? " " : "")+x.normal.join(" ");
    const scramble = () => { const p = parse(elInput.value); return [...rev(p.inverse), ...p.normal]; };
    const AXES = {"U/D": "UD", "F/B": "FB", "R/L": "RL"};
    // quarter turn の面から DR の軸を決める。half turn だけなら ctx
    const axisOf = (moves, ctx) => {
        if (moves.some(m => !/^[URFDLB][2']?$/.test(m))) return null;
        const q = new Set(moves.filter(m => m[1]!="2").map(m => m[0]));
        if (q.size==0) return ctx || "U/D";
        const a = Object.keys(AXES).filter(k => [...q].every(f => AXES[k].includes(f)));
        return a.length ? a[0] : null;
    };
    const msg = (box, t) => { box.innerHTML = `<p class="tool-msg">${t}</p>`; };
    const ERR = {
        worker: "計算を開始できませんでした。ページを読み込み直してください。",
        long: "手数が多すぎます。",
    };

    // ---- 画面の切り替え ----
    const TABS = ["var", "ins", "eo"];
    const pickTab = t => {
        for (const k of TABS) {
            el("tool_tab_"+k).setAttribute("aria-selected", k==t);
            el("tool_"+k).hidden = k!=t;
        }
    };
    const open = t => {
        pickTab(t);
        const s = scramble();
        for (const b of modal.querySelectorAll(".tool-scr")) b.textContent = s.length ? s.join(" ") : "(スクランブル欄が空です)";
        if (t=="eo") eoLoad();
        modal.hidden = false;
        el("tools_close").focus();
    };
    const close = () => { modal.hidden = true; };
    for (const k of TABS) {
        el("tool_tab_"+k).addEventListener("click", () => open(k));
        el("tool_open_"+k).addEventListener("click", () => open(k));
    }
    el("tools_close").addEventListener("click", close);
    modal.addEventListener("click", e => { if (e.target==modal) close(); });
    document.addEventListener("keydown", e => { if (e.key=="Escape" && !modal.hidden) close(); });

    // ---- 同値変形 ----
    const vIn = el("var_input"), vPre = el("var_pre"), vPost = el("var_post"), vAxis = el("var_axis"), vE = el("var_ignore"), vOut = el("var_out");
    let vRun = 0;
    const runVar = async () => {
        const p = parse(vIn.value), a = parse(vPre.value), b = parse(vPost.value);
        if (p.inverse.length+a.inverse.length+b.inverse.length) return msg(vOut, "括弧は使えません。normal か inverse のどちらか片側の手順を入れてください。");
        if (p.rest || a.rest || b.rest) return msg(vOut, `読めない文字があります: ${esc(p.rest+a.rest+b.rest)}`);
        if (!p.normal.length) return msg(vOut, "手順を入れてください。");
        const axis = vAxis.value=="auto" ? axisOf(p.normal, null) : vAxis.value;
        const bad = () => msg(vOut, "DR の中の手順だけを変形できます。quarter turn は1つの軸の面(U/D 軸なら U と D)だけにしてください。");
        if (!axis) return bad();
        const run = ++vRun;
        msg(vOut, "計算中…");
        const r = await ask({tool: "variants", moves: p.normal, axis, ignoreE: vE.checked, pre: a.normal, post: b.normal});
        if (run!=vRun) return;
        if (r.error=="axis") return bad();
        if (r.error) return msg(vOut, r.error=="long" ? "変形する手順は12手までです。" : ERR[r.error] || esc(r.error));
        const X = {"U/D": "E", "F/B": "S", "R/L": "M"}[axis];
        const ctx = a.normal.length+b.normal.length>0;
        const src = r.input.join(" ");
        const items = r.items.filter(x => x.moves.join(" ")!=src);
        const best = items.length ? items[0].tot : Infinity;
        const same = items.find(x => x.same);
        const sameNote = best<r.nTot && same && same.tot>best ? `。中層まで完全に同じ形では ${Math.min(same.tot, r.nTot)}手` : best<r.nTot && !same ? "。中層まで完全に同じ短い形はありません" : "";
        let h = `<p class="tool-sum">${best<r.nTot ? `<b>${r.nTot}手 → ${best}手</b> に短くできます` : "これより短い同値の手順はありません"}${ctx ? "(前後の手との打ち消しを含む)" : ""}${sameNote}。同じ長さ以下の別の形: ${Math.max(0, r.total-1)}個<span class="sub">${axis} 軸 DR の手順として計算</span></p>`;
        h += `<ul class="tool-list">`+items.map((x, i) => {
            const n = ctx ? `${x.tot}手 <small>(この部分 ${x.len})</small>` : `${x.len}手`;
            const tag = x.same ? `<span class="tag is-success is-light">完全に同じ</span>` : `<span class="tag is-light">${X}層: ${sliceStateText(X, x.e)}</span>`;
            const hold = x.k ? `<span class="tag is-warning is-light">このあと ${r.holds[x.k]} に持ち替えて続ける</span>` : "";
            return `<li${i>=20 ? " hidden" : ""}><span class="tool-mv">${x.moves.join(" ") || "(手なし)"}</span><span class="tool-n${x.tot<r.nTot ? " is-good" : ""}">${n}</span><span class="tool-tags">${tag}${hold}</span></li>`;
        }).join("")+`</ul>`;
        if (items.length>20) h += `<button type="button" class="button is-small is-light tool-more">残り ${items.length-20} 件を表示</button>`;
        vOut.innerHTML = h;
    };
    el("var_run").addEventListener("click", runVar);
    for (const x of [vE, vAxis]) x.addEventListener("change", () => { if (vIn.value.trim()) runVar(); });
    for (const x of [vIn, vPre, vPost]) x.addEventListener("keydown", e => { if (e.key=="Enter") { e.preventDefault(); runVar(); } });
    modal.addEventListener("click", e => {
        const b = e.target.closest(".tool-more");
        if (!b) return;
        for (const li of b.parentElement.querySelectorAll("li[hidden]")) li.hidden = false;
        b.remove();
    });
    const openVariants = d => {
        vIn.value = d.moves.join(" ");
        vPre.value = d.pre.join(" ");
        vPost.value = d.post.join(" ");
        vAxis.value = d.axis;
        open("var");
        runVar();
    };

    // ---- スケルトンへのスライスインサート ----
    const iIn = el("ins_input"), iOut = el("ins_out");
    let iRun = 0;
    const runIns = async () => {
        const s = scramble(), p = parse(iIn.value);
        if (!s.length) return msg(iOut, "先にスクランブル欄にスクランブルを入れてください。");
        if (p.rest) return msg(iOut, `読めない文字があります: ${esc(p.rest)}`);
        if (!p.normal.length && !p.inverse.length) return msg(iOut, "スケルトンを入れてください。");
        const run = ++iRun;
        msg(iOut, "計算中…");
        const r = await ask({tool: "insert", scramble: s, normal: p.normal, inverse: p.inverse});
        if (run!=iRun) return;
        if (r.error=="corner") return msg(iOut, "コーナーがそろっていません。スライスインサートはコーナーがそろったスケルトンに使います。");
        if (r.error) return msg(iOut, r.error=="long" ? "スケルトンは30手までです。" : ERR[r.error] || esc(r.error));
        const sk = r.skeleton.length;
        if (r.done && !r.items.length) return msg(iOut, `インサートなしでそろっています(${sk}手)。スライスを4か所まで入れて短くする方法は見つかりませんでした。`);
        if (!r.items.length) return msg(iOut, `4か所以内・+5手以内のスライスインサートではそろいませんでした(スケルトン ${sk}手)。`);
        const left = ["E", "M", "S"].filter(X => !r.left[X] || r.left[X].type!="t").map(X => `${X}: ${sliceStateText(X, r.left[X])}`).join(" / ");
        let h = `<p class="tool-sum"><b>最短 ${r.items[0].solution.length}手</b>(スケルトン ${sk}手)。見つかった入れ方 ${r.total}個<span class="sub">${r.done ? "スケルトンはもう揃っています。スライスの打ち消しで短くなるものだけを並べます" : `残り: ${left || "センターだけ"}`}</span></p><ul class="tool-list">`;
        h += r.items.map((x, i) => {
            const mk = new Map();
            for (const y of x.insert) mk.set(y.pos, (mk.get(y.pos) || "")+y.mark);
            const txt = [];
            for (let j=0; j<=sk; j++) {
                if (mk.has(j)) txt.push(`<b class="ins-mark">${esc(mk.get(j))}</b>`);
                if (j<sk) txt.push(r.skeleton[j]);
            }
            const seen = new Set();
            const u = a => a.filter(y => !seen.has(y.mark) && seen.add(y.mark)).map(y => `<b class="ins-mark">${esc(y.mark)}</b>=${y.move}`).join(" ");
            let vr = "";
            if (x.vr && x.vr.ht.length) {
                const q = u(x.vr.qt), ht = u(x.vr.ht);
                vr = `<p class="vr-line"><b>VR</b> ${q ? q+" → " : ""}残り: ${x.vr.slice}層 ${sliceStateText(x.vr.slice, x.vr.state)} → ${ht}</p>`;
                seen.clear();
            }
            return `<li${i>=10 ? " hidden" : ""}><span class="tool-mv">${txt.join(" ")}</span><span class="tool-n">${x.solution.length}手</span>
                <div class="tool-det"><p>${u(x.insert)} <span class="tag ${insertAxes(x.insert).length>1 ? "is-info " : ""}is-light">${insertName(x.insert)} (${insertAxes(x.insert).join(" + ")})</span></p>${vr}<p class="tool-sol">${x.solution.join(" ")}</p></div></li>`;
        }).join("")+`</ul>`;
        if (r.items.length>10) h += `<button type="button" class="button is-small is-light tool-more">残り ${r.items.length-10} 件を表示</button>`;
        iOut.innerHTML = h;
    };
    el("ins_run").addEventListener("click", runIns);

    // ---- EO の見逃しチェック ----
    const EKEY = "dr_finder_eochk";
    const eIn = el("eochk_input"), eMax = el("eochk_max"), eOut = el("eochk_out");
    let eRun = 0, eFor = null;
    const eoStore = () => { try { return JSON.parse(localStorage.getItem(EKEY)) || []; } catch (e) { return []; } };
    const eoLoad = () => {
        const k = scramble().join(" ");
        if (k==eFor) return;
        eFor = k;
        const x = eoStore().find(y => y.scr==k);
        eIn.value = x ? x.text : "";
        eOut.innerHTML = "";
    };
    const eoSave = () => {
        if (!eFor) return;
        const l = eoStore().filter(y => y.scr!=eFor);
        if (eIn.value.trim()) l.unshift({scr: eFor, text: eIn.value});
        try { localStorage.setItem(EKEY, JSON.stringify(l.slice(0, 50))); } catch (e) {}
    };
    // 書き方の違いをそろえる: 平行な手の順番と、最後の quarter turn の向き
    const PAIR = {U: "UD", D: "UD", F: "FB", B: "FB", R: "RL", L: "RL"};
    const canonSide = a => {
        const w = a.slice();
        for (let i=0; i+1<w.length; i++) if (PAIR[w[i][0]]==PAIR[w[i+1][0]] && w[i][0]>w[i+1][0]) [w[i], w[i+1]] = [w[i+1], w[i]];
        for (let i=w.length-1; i>=0 && PAIR[w[i][0]]==PAIR[w[w.length-1][0]]; i--) if (w[i][1]=="'") w[i] = w[i][0];
        return w.join(" ");
    };
    const canon = x => `(${canonSide(x.inverse)})${canonSide(x.normal)}`;
    const typeOf = x => {
        const a = x.normal.length, b = x.inverse.length;
        return a && b ? `NISS ${Math.min(a, b)}+${Math.max(a, b)}` : b ? "straight(inverse)" : "straight(normal)";
    };
    // 結果のツリーにある EO なら、その行へ移動できる
    const treeLi = x => {
        const k = eoSearchKeys(show(x)).canonical;
        return [...elDRs.querySelectorAll(":scope > li.eo-item")].find(li => li.dataset.eoKey==k);
    };
    const runEO = async () => {
        const s = scramble();
        if (!s.length) return msg(eOut, "先にスクランブル欄にスクランブルを入れてください。");
        eoSave();
        const lines = eIn.value.split("\n").map(t => ({text: t.replace(/\/\/.*$/, "").trim(), ...parse(t)})).filter(x => x.normal.length+x.inverse.length);
        const max = +eMax.value;
        const run = ++eRun;
        msg(eOut, "計算中…");
        const r = await ask({tool: "eo", scramble: s, maxDepth: max, list: lines.map(x => ({normal: x.normal, inverse: x.inverse}))});
        if (run!=eRun) return;
        if (r.error) return msg(eOut, ERR[r.error] || esc(r.error));
        const all = r.eos.map(x => ({...x, n: x.normal.length+x.inverse.length, key: canon(x)}));
        const mine = new Set(lines.map(canon));
        const got = all.filter(x => mine.has(x.key)), gotId = new Set(got.map(x => x.id));
        const miss = all.filter(x => !gotId.has(x.id));
        for (const x of miss) x.eq = got.find(y => x.htr.includes(y.id) || y.htr.includes(x.id));
        const known = new Set(all.map(x => x.key));
        const notEO = lines.filter((x, i) => r.checked[i].length==0);
        const outside = lines.filter((x, i) => r.checked[i].length>0 && !known.has(canon(x)));
        const eqN = miss.filter(x => x.eq).length;
        let h = `<p class="tool-sum">${max}手以下の EO ${all.length}個のうち <b>${got.length}個</b> を見つけています。見逃し <b>${miss.length}個</b>${eqN ? `(うち ${eqN}個は、見つけた EO と HTR 的に等価)` : ""}<span class="sub">はじめの bad edge: ${Object.entries(r.bad).map(([a, n]) => `${a} ${n}`).join(" / ")}</span></p>`;
        if (notEO.length) h += `<p class="tool-warn">EO になっていない行: ${notEO.map(x => esc(x.text)).join(" 、 ")}</p>`;
        if (outside.length) h += `<p class="tool-warn">EO ですが一覧にない行(${max+1}手以上、または遠回りのもの): ${outside.map(x => esc(x.text)).join(" 、 ")}</p>`;
        const lens = [...new Set(all.map(x => x.n))].sort((a, b) => a-b);
        for (const n of lens) {
            const g = all.filter(x => x.n==n), m = miss.filter(x => x.n==n);
            h += `<details class="eochk-g"${n<=4 ? " open" : ""}><summary>${n}手: ${g.length-m.length}/${g.length}個${m.length ? ` — 見逃し ${m.length}個` : " — 全部見つけています"}</summary>`;
            m.sort((a, b) => !!a.eq-!!b.eq || a.axis.localeCompare(b.axis) || typeOf(a).localeCompare(typeOf(b)));
            h += `<ul class="tool-list">`+m.map(x => `<li><button type="button" class="tool-mv eochk-go" data-k="${esc(show(x))}">${esc(show(x))}</button><span class="tool-n">${x.axis}</span><span class="tool-tags"><span class="tag is-light">${typeOf(x)}</span>${x.eq ? `<span class="tag is-success is-light">${esc(show(x.eq))} と等価</span>` : ""}</span></li>`).join("")+`</ul></details>`;
        }
        eOut.innerHTML = h;
        for (const b of eOut.querySelectorAll(".eochk-go")) if (!treeLi(parse(b.dataset.k))) { b.disabled = true; }
    };
    el("eochk_run").addEventListener("click", runEO);
    eIn.addEventListener("change", eoSave);
    eOut.addEventListener("click", e => {
        const b = e.target.closest(".eochk-go");
        const li = b && treeLi(parse(b.dataset.k));
        if (!li) return;
        close();
        elEOSearch.value = b.dataset.k;
        runEOSearch();
        setTab("edh");
        treeOpen(li, true);
        li.scrollIntoView({block: "start"});
        li.classList.add("jump-hit");
        setTimeout(() => li.classList.remove("jump-hit"), 1600);
    });
    return {open, openVariants, axisOf, ask, _canon: canon, _parse: parse, _helper: () => helper};
})();

// ===== 最短手数(optimal)=====
//  探索は optimal.js(WebAssembly)を複数のワーカーで動かす。短い手数から順に「解なし」を確かめ、最初に見つかった手数が最短。
const Opt = (() => {
    const el = id => document.getElementById(id);
    const elNum = el("opt_num"), elDiff = el("opt_diff"), elBar = el("opt_bar"), elStatus = el("opt_status"), elRun = el("opt_run"),
        elAll = el("opt_all"), elCopy = el("opt_copy"), elAuto = el("opt_auto"), elCores = el("opt_cores"), elList = el("opt_list"), elMore = el("opt_more"), elNote = el("opt_note");
    const store = (k, v) => { try { if (v===undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) {} return null; };
    elAuto.checked = store("dr_finder_opt_auto")!="0";
    if ([...elCores.options].some(o => o.value==store("dr_finder_opt_cores"))) elCores.value = store("dr_finder_opt_cores");
    const FACES = "URFDLB", KS = ["", "2", "'"];
    const toIdx = m => FACES.indexOf(m[0])*3+(m[1]=="2" ? 1 : m[1]=="'" ? 2 : 0);
    const toMove = i => FACES[i/3|0]+KS[i%3];
    const cores = () => {
        if (+elCores.value) return +elCores.value;
        const hc = navigator.hardwareConcurrency || 2;
        const touch = window.matchMedia && matchMedia("(pointer: coarse)").matches;
        return Math.max(1, Math.min(hc>2 ? hc-1 : hc, touch ? 3 : 6));
    };
    // EDH / non-EDH の探索中は、空いているコアだけを使う
    const active = () => hold ? Math.max(0, (navigator.hardwareConcurrency || 2)-3) : 99;

    // ---- ワーカー(距離表は1つ目が作り、ほかへ配る)
    let pool = [], poolN = 0, prep = 0, failed = null;
    const kill = () => { for (const w of pool) w.w.terminate(); pool = []; poolN = 0; prep = 0; };
    const make = (table, half) => {
        const x = {w: new Worker("optimal.js?v=20261229b"), ready: false, busy: false};
        x.w.onmessage = e => onMsg(x, e.data);
        x.w.onerror = () => fail("この端末では最短手数の探索を動かせませんでした。");
        x.w.postMessage({cmd: "boot", table, half}, table ? [table] : []);
        pool.push(x);
        return x;
    };
    const ensure = () => {
        const n = cores();
        if (pool.length && poolN==n) return;
        kill();
        poolN = n;
        make(null);
    };
    const fail = t => { kill(); failed = t; if (st) st.running = false; render(); };
    const onMsg = (x, d) => {
        if (!pool.includes(x)) return;
        if (d.type=="prep") { if (x==pool[0]) { prep = d.p; render(); } return; }
        if (d.type=="error") { fail(/simd|CompileError|WebAssembly/i.test(d.error) ? "このブラウザは最短手数の探索(WebAssembly SIMD)に対応していません。" : "最短手数の探索でエラーが起きました。"); return; }
        // 表の前半ができた: ほかのワーカーに配り、後半を分担する
        if (d.type=="half") {
            x.half = true;
            if (pool.length<poolN) { pool[0].w.postMessage({cmd: "export"}); return; }
            if (pool.every(y => y.half)) pool.forEach((y, i) => y.w.postMessage({cmd: "gen2", i, of: pool.length}));
            return;
        }
        if (d.type=="part") {
            x.part = {at: d.at, buf: d.buf};
            if (pool.some(y => !y.part)) return;
            pool.forEach((y, i) => y.w.postMessage({cmd: "merge", parts: pool.filter(z => z!=y).map(z => z.part), save: i==0}));
            for (const y of pool) y.part = null;
            return;
        }
        if (d.type=="ready") {
            x.ready = true;
            if (x==pool[0]) prep = 1;
            if (pool.length<poolN) pool[0].w.postMessage({cmd: "export"});
            pump();
            render();
            return;
        }
        if (d.type=="table") { if (pool.length<poolN) make(d.table, !pool[0].ready); return; }
        if (d.type=="done") {
            x.busy = false;
            onDone(d);
            pump();
            render();
        }
    };

    // ---- 1つのスクランブルの状態。同じスクランブルに戻ったら続きから
    const cache = new Map();
    let st = null, job = 0, hold = false, soon = 0;
    const fresh = key => ({key, moves: key.split(" ").filter(x => x).map(toIdx), depth: 0, lb: null, tasks: null, next: 0, done: 0, back: [], out: 0,
        ms: 0, nodes: 0, prevNodes: 0, rate: 0, best: null, sols: new Set(), all: false, running: false, wantAll: false, views: new Map(), shown: 5});
    const splitOf = d => d<=13 ? 0 : d<=16 ? 2 : 3;
    // 残りの時間(秒)。1手深くなると調べる量は約13.9倍
    const speed = () => Math.max(1, st.rate)*Math.max(1, Math.min(active(), pool.filter(x => x.ready).length));
    const leftSec = () => !st.rate ? 0 : st.tasks && st.done>0 ? st.nodes/st.done*(st.tasks-st.done)/speed() : st.prevNodes ? st.prevNodes*13.9/speed() : 0;
    const finishedLen = () => st.tasks!==null && st.done>=st.tasks;
    const pump = () => {
        if (!st || !st.running) return;
        let room = active()-pool.filter(x => x.busy).length;
        for (const x of pool) {
            if (!x.ready || x.busy) continue;
            if (room--<=0) return;
            const s = splitOf(st.depth);
            let lo, hi;
            if (st.tasks===null) {
                if (st.out>0) return;           // 件数がわかるまで待つ
                [lo, hi] = s ? [0, 0] : [0, 1];
            } else if (st.back.length) {
                [lo, hi] = st.back.pop();
            } else {
                if (st.next>=st.tasks) return;
                // 1回が 0.3〜0.5 秒くらいになる量ずつ渡す(すぐ止められるように)
                const per = st.done>0 ? st.nodes/st.done : (st.prevNodes*13.9 || 1)/st.tasks;
                const k = Math.max(1, Math.min(200, Math.round(.4*Math.max(5e6, st.rate)/Math.max(1, per))));
                lo = st.next; hi = Math.min(st.tasks, lo+k);
                st.next = hi;
            }
            x.busy = true;
            st.out++;
            x.w.postMessage({cmd: "run", job, moves: st.moves, depth: st.depth, split: s, lo, hi});
        }
    };
    const canon = q => {
        const a = q.slice();
        for (let i=0; i+1<a.length; i++) if ((a[i]/3|0)==(a[i+1]/3|0)+3) [a[i], a[i+1]] = [a[i+1], a[i]];
        return a.map(toMove).join(" ");
    };
    const onDone = d => {
        if (d.job!=job || !st) return;
        st.out--;
        if (st.lb===null) {
            st.lb = d.lb;
            if (d.depth<d.lb) { st.depth = d.lb; st.tasks = null; return; }
        }
        const s = splitOf(d.depth);
        if (st.tasks===null) {
            st.tasks = s ? d.tasks : 1;
            if (s) { st.next = 0; if (d.tasks==0) st.tasks = 0; }
            else st.next = 1;
        }
        const n = s ? d.hi-d.lo : 1;
        st.done += n;
        st.nodes += d.nodes;
        if (d.ms>50) { const r = d.nodes/d.ms*1000; st.rate = st.rate ? st.rate*.8+r*.2 : r; }
        if (d.sols.length) {
            if (st.best===null) st.best = d.depth;
            let add = false;
            for (const q of d.sols) { const c = canon(q); if (!st.sols.has(c)) { st.sols.add(c); add = true; } }
            if (add) interpret(st);
        }
        if (finishedLen() && st.out==0) {
            if (st.best!==null) { st.all = true; st.running = false; return; }
            st.prevNodes = st.nodes;
            st.depth++; st.tasks = null; st.next = 0; st.done = 0; st.nodes = 0;
            return;
        }
        // 最初の解が出たら止める。残りがすぐ終わるときは、同じ手数の解も全部出す
        if (st.best!==null && !st.wantAll && leftSec()>20) st.running = false;
    };

    // ---- 解を EDH / non-EDH の段に読み替える
    const interpret = async s => {
        const list = [...s.sols].filter(x => x && !s.views.has(x)).slice(0, 60);
        if (!list.length) { render(); return; }
        for (const x of list) s.views.set(x, null);
        const r = await Tools.ask({tool: "interpret", scramble: s.key.split(" "), list: list.map(x => x.split(" ")), eoMax: +elEOMaxDepth.value});
        list.forEach((x, i) => s.views.set(x, Array.isArray(r) ? r[i] : {edh: [], xdr: []}));
        if (s==st) { renderList(); }
    };
    const H = {nodeHtml, ecSwap: x => xdrCFirst(x), countText: (n, diff, total) => `${n}/${total}`};
    const side = x => [x.inverse.length ? `(${x.inverse.join(" ")})` : "", x.normal.join(" ")].filter(y => y).join(" ");
    const infoItems = i => [i.axis, `${i.htrSubset[2]}QT`, `HTR-${xdrCFirst(i.HTRm)}`, i.hyperParity, i.htrSubset];
    const solRow = sol => `<div class="skeleton"><span class="sk-label">Solution (${sol.split(" ").length})</span>${sol}</div>`;
    const stepHtml = (x, sol) => {
        const metas = [], tags = [];
        if (x.kind=="EO") metas.push([x.axis, `DR-${xdrCFirst(x.drm)} (${x.drAxis})`]);
        if (x.kind=="RZP") metas.push([x.drAxis, `<b>DR-${xdrCFirst(x.drm)}</b>`]);
        if (x.info) metas.push(infoItems(x.info));
        if (x.trigger) tags.push(`<span class="tag is-light" title="DR trigger">trigger: ${x.trigger}</span>`);
        if (x.breaks) tags.push(`<span class="tag is-light" title="HTR のあとに四分の一回転が残っています">HTR breaking あり</span>`);
        if (x.normal.length && x.inverse.length) tags.push(`<span class="tag is-light">NISS</span>`);
        return nodeHtml({moves: side(x), kind: x.kind, count: `${x.count}/${x.total}`, metas, tags, extra: x.kind=="finish" ? solRow(sol) : ""});
    };
    const stepText = x => `${side(x)}${x.count ? " " : ""}// ${x.kind}${x.kind=="EO" ? ` (${x.axis})` : x.kind=="RZP" ? ` (${x.drAxis}, DR-${xdrCFirst(x.drm)})` : x.info ? ` (${infoItems(x.info).join(", ")})` : ""} (${x.count}/${x.total})`;
    const edhView = (v, sol) => ({
        head: `<span class="route-badge rb-edh">EDH</span>EO <b>${v.eo}</b> → DR <b>${v.dr}</b> → HTR <b>${v.htr}</b>`,
        html: v.steps.map(x => stepHtml(x, sol)).join(""),
        text: v.steps.map(stepText).join("\n"),
    });
    const xdrView = (v, sol) => {
        const r = v.route, k = XDR_KINDS[r.kind], p = xdrHeadParts(r, v.info, H);
        let html = p.seoHtml+p.rzpHtml+p.xsHtml, lines = [...p.lines];
        if (!p.xsIsDR) {
            const sw = r.fixSide!=(r.xsSide || r.side), mv = xdrMoves(r.fix, r.fixSide=="inverse");
            html += nodeHtml({moves: mv, kind: "DR", count: `${r.fix.length}/${r.total}`,
                tags: [...(sw ? [`<span class="tag is-link is-light">NISS → ${r.fixSide}</span>`] : []), `<span class="tag is-light slice-tag">${r.xs} slice${r.xs==1 ? "" : "s"}</span>`], metas: [infoItems(v.info)]});
            lines.push(`${mv} // DR (${infoItems(v.info).join(", ")}, ${r.xs} slice${r.xs==1 ? "" : "s"}) (${r.fix.length}/${r.total})`);
        }
        return {
            head: `<span class="route-badge rb-xdr">non-EDH</span><span class="xchip k-${r.kind} is-on" title="${k.title}">${k.label}</span>${p.seoLabel} <b>${v.eo}</b> → DR <b>${v.dr}</b> → HTR <b>${v.htr}</b>`,
            html: html+v.steps.map(x => stepHtml(x, sol)).join(""),
            text: [...lines, ...v.steps.map(stepText)].join("\n"),
        };
    };
    const viewsOf = (v, sol) => [...v.edh.map(x => edhView(x, sol)), ...v.xdr.map(x => xdrView(x, sol))];
    const easy = v => v ? Math.min(...v.edh.map(x => x.score), 99) : 100;     // 段の手数が短いものを上に
    const order = () => [...st.sols].filter(x => x).sort((a, b) => easy(st.views.get(a))-easy(st.views.get(b)));
    const copy = async (b, text) => {
        const t = b.textContent;
        try { await navigator.clipboard.writeText(text); b.textContent = "コピーしました"; } catch (e) { b.textContent = "コピー失敗"; }
        setTimeout(() => { b.textContent = t; }, 1500);
    };
    let listKey = "";
    const renderList = () => {
        const list = st ? order() : [];
        const show = list.slice(0, st ? st.shown : 0);
        elMore.style.display = list.length>show.length ? "" : "none";
        elMore.textContent = `もっと見る(残り ${list.length-show.length}個)`;
        elCopy.style.display = list.length ? "" : "none";
        elNote.style.display = list.length ? "" : "none";
        const key = (st ? st.key : "")+"|"+show.map(x => x+(st.views.get(x) ? 1 : 0)).join("|");
        if (key==listKey) return;
        listKey = key;
        // 開いている内訳はそのままにする
        const opened = new Set([...elList.querySelectorAll("details[open]")].map(d => d.dataset.k)), had = new Set([...elList.querySelectorAll(".opt-sol")].map(d => d.dataset.sol));
        elList.innerHTML = show.map((sol, n) => {
            const v = st.views.get(sol);
            const vs = v ? viewsOf(v, sol) : [];
            const first = v ? [0, v.edh.length] : [];        // EDH と non-EDH の1つ目
            return `<section class="opt-sol" data-sol="${sol}"><div class="opt-sol-head"><span class="opt-sol-mv">${sol}</span><span class="tag is-light">${sol.split(" ").length}手</span></div>`
                +(v ? "" : `<p class="sub">段に分けています…</p>`)
                +vs.map((x, i) => {
                    const k = sol+"#"+i, on = had.has(sol) && opened.size ? opened.has(k) : n==0 && first.includes(i);
                    return `<details data-k="${k}"${on ? " open" : ""}><summary>${x.head}</summary><div class="steps">${x.html}</div><div class="opt-copy-row"><button type="button" class="button is-small is-light" data-copy="${i}">コピー</button></div></details>`;
                }).join("")+`</section>`;
        }).join("");
    };
    elList.addEventListener("click", e => {
        const b = e.target.closest("button[data-copy]");
        if (!b) return;
        const sol = b.closest(".opt-sol").dataset.sol;
        copy(b, viewsOf(st.views.get(sol), sol)[+b.dataset.copy].text+`\nSolution: ${sol} (${sol.split(" ").length}, optimal)`);
    });
    elMore.addEventListener("click", () => { st.shown += 10; renderList(); });
    elCopy.addEventListener("click", () => copy(elCopy, `Scramble: ${st.key}\nOptimal: ${st.best}\n`+order().join("\n")));

    const secText = s => s<90 ? `約${Math.max(1, Math.round(s))}秒` : `約${Math.round(s/60)}分`;
    const render = () => {
        const s = st;
        let num = "—", bar = null, text = "", run = "最短手数を調べる";
        elRun.disabled = !s;
        const pct = s && s.tasks ? Math.floor(100*s.done/s.tasks) : 0;
        if (failed) text = failed;
        else if (!s) text = "スクランブルの最短手数(HTM)を、それより短い解がないことまで調べて求めます。";
        else if (s.best!==null) {
            num = `${s.best}<small>手</small>`;
            const n = [...s.sols].filter(x => x).length;
            text = s.best==0 ? "はじめから揃っています。" : `${s.best-1}手以下の解はありません。`+(s.all ? `${s.best}手の解は全部で ${n}個です。` : `${s.best}手の解を ${n}個見つけました(${pct}% 調査済み)。`);
            if (s.running) { bar = pct; text += ` 残り${secText(leftSec())}。`; }
        } else if (s.running || s.depth>0) {
            if (s.lb===null && prep<1) { text = `準備中です(表を作るのは初回だけです)。${Math.round(prep*100)}%`; bar = prep*100; }
            else {
                num = `${s.depth}<small>手以上</small>`;
                text = `${s.depth-1}手以下の解はありません。`+(s.tasks ? `${s.depth}手を調査中 ${pct}%` : `${s.depth}手を調査中`);
                const l = leftSec();
                if (s.running && l>3) text += `・この手数を調べ終わるまで最大${secText(l)}`;
                if (!s.running) text += "(停止中)";
                bar = pct;
            }
            if (!s.running) run = "続きから調べる";
        }
        if (s && s.running) run = hold && active()==0 ? "ほかの探索が終わるのを待っています" : "停止";
        elNum.innerHTML = num;
        elStatus.textContent = text;
        elBar.style.display = bar===null ? "none" : "";
        if (bar!==null) elBar.firstElementChild.style.width = bar+"%";
        elRun.textContent = run;
        elRun.style.display = s && s.best!==null && !s.running ? "none" : "";
        elAll.style.display = s && s.best!==null && !s.all && !s.running ? "" : "none";
        if (elAll.style.display=="") elAll.textContent = `${s.best}手の解をすべて探す(${secText(leftSec())})`;
        const d = [];
        if (s && s.best!==null) for (const [k, name] of [["edh", "EDH"], ["xdr", "non-EDH"]]) {
            const b = tabState[k].best;
            if (b!==null && !tabState[k].off) d.push(`<span>${name} の最短 <b>${b}手</b>(${b==s.best ? "最短と同じ" : "+"+(b-s.best)})</span>`);
        }
        elDiff.innerHTML = d.join("");
        const t = tabState.opt;
        t.best = s ? s.best : null;
        t.running = !!(s && s.running);
        t.text = s && s.best===null && s.depth>=10 ? `≥${s.depth}` : null;
        renderTabBest("opt");
        renderList();
    };
    const go = all => {
        if (!st || st.all) return;
        failed = null;
        st.running = true;
        st.paused = false;
        if (all) st.wantAll = true;
        ensure();
        pump();
        render();
    };
    // 止める: 計算中の分は捨てずに待つ
    const pause = () => { if (st) st.running = false; render(); };
    elRun.addEventListener("click", () => { if (st && st.running) { st.paused = true; pause(); } else go(false); });
    elAll.addEventListener("click", () => go(true));
    elAuto.addEventListener("change", () => store("dr_finder_opt_auto", elAuto.checked ? "1" : "0"));
    elCores.addEventListener("change", () => {
        store("dr_finder_opt_cores", elCores.value);
        const on = st && st.running;
        if (st) requeue();
        kill();
        if (on) go(st.wantAll);
    });
    // 計算中の分をやり直しにする(ワーカーを止める・別のスクランブルへ移るとき)
    const requeue = () => {
        job++;
        if (st.out>0) { st.out = 0; st.tasks = null; st.next = 0; st.done = 0; st.nodes = 0; }
    };
    // 自動で調べる設定なら、表の用意だけ先に始めておく
    if (elAuto.checked) setTimeout(() => { if (!pool.length && !failed) ensure(); }, 1500);
    return {
        // EDH / non-EDH の探索の始まり: スクランブルが変わったら入れ替え、同じなら続きを残す
        scramble(moves) {
            const key = moves.join(" ");
            hold = true;
            if (!st || st.key!=key) {
                if (st) { requeue(); st.running = false; }
                st = cache.get(key) || fresh(key);
                cache.delete(key);
                cache.set(key, st);
                if (cache.size>20) cache.delete(cache.keys().next().value);
            }
            clearTimeout(soon);
            const s = st;
            soon = setTimeout(() => { if (s==st && hold && (st.running || elAuto.checked && st.best===null && !st.paused)) go(st.wantAll); }, 300);
            render();
        },
        // 探索が終わった(finished)か、止められた
        idle(finished) {
            hold = false;
            clearTimeout(soon);
            if (!st) return;
            if (!finished) { pause(); return; }          // 「停止」を押したときは、こちらも止める
            if (st.running) go(st.wantAll);
            else if (elAuto.checked && st.best===null && !st.paused) go(false);
            else render();
        },
        _state: () => st, _pool: () => pool,
    };
})();

// 共有リンクで開いたときは、そのスクランブルをすぐ探す
{
    const m = location.hash.match(/^#s=(.+)$/);
    if (m) {
        try { elInput.value = decodeURIComponent(m[1]); search(); } catch (e) {}
    }
}
