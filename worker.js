/*
重複排除について。
抜けを無くし、重複をできるだけ排除するため、次のルールを設ける。

1. 直前の手と同じ面は回さない。
  これによって、 F F2 などの無意味な手順を排除する。

2. B面の後にF面、L面の後にR面、D面の後にU面は回さない。
  これによって、 F B と B F の両方を探索することを避ける。

3. （F/B軸の）EOの最終手は  F か B 、（U/D軸の）RZPの最終手は R か L 、（U/D軸の）DRの最終手は U か D に限る。
  これによって、
    EO: ... F, RZP: U2 ...
    EO: ... F U2, RZP: ...
  のような重複を避ける。

  また、 ... F と ... F' のような実質的に同じEOなどを出力しないようにする。
  逆回転については、次のステップの最初に手数としてカウントしない180度回転も探索するようにする。
  対面を連続して回してステップを完了させる場合は、最終手のみこの扱いをする。
  2のルールと合わせ、次のように列挙する。
    EO: ... F B, RZP: ...
    EO: ... F B, RZP: B2 ...
    EO: ... F' B, RZP: ...
    EO: ... F' B, RZP: B2
  最終手の1手前も F のみにして、次のステップで180度回転のほうが良いとは思うが、面倒。

  キャンセルの180度回転は、2. のルールの対象外。
    EO: ... B, RZP: B2 F2 ...
  のような手順を逃さないため。
    EO: ... B, RZP: B2 F2 B2 ...
  のような手順を生成しないため、最後の F2 の後に B2 を回さないようにする必要がある（未実装）。

  0手でステップを完了することも認める。
  ただし、前のステップの最終手を逆回しする手がある場合は不可。
  この逆回しの手は次のステップでも回せるはず。
*/

let standalone = false;
if (typeof postMessage=="undefined") {
    postMessage = console.log;
    standalone = true;
}

// 探索結果は少しずつまとめて送る(1件ずつ送るとコピーと画面更新が重いため)。
// 最初の結果はすぐ届くよう、前回の送信から一定時間たったら送る。
const outBuffer = [];
let lastFlush = 0;
// non-EDH だけを受け持つワーカー(EDH と並列に動かす)では、EDH の結果は送らない
let onlyXDR = false;
function post(msg) {
    if (onlyXDR && !(msg.type.startsWith("xdr") || msg.type=="end")) return;
    outBuffer.push(msg);
    if (outBuffer.length>=500) {
        flushPost();
        return;
    }
    const now = Date.now();
    if (now-lastFlush>=60) {
        flushPost();
    }
}
function flushPost() {
    if (outBuffer.length>0) {
        postMessage({type: "batch", items: outBuffer.splice(0)});
    }
    lastFlush = Date.now();
}

// 手、手順を逆にする。
function reverse(m) {
    if (typeof m=="string") {
        if (m==" ") {
            return " ";
        }
        if (m.length==1) {
            return m+"'";
        }
        if (m[1]=="2") {
            return m;
        }
        if (m[1]=="'") {
            return m[0];
        }
    } else {
        let r = [];
        for (let i=m.length-1; i>=0; i--) {
            r.push(reverse(m[i]));
        }
        return r;
    }
}

/*
              0  1  2
              3  4  5
              6  7  8
     9 10 11|18 19 20|27 28 29|36 37 38
    12 13 14|21 22 23|30 31 32|39 40 41
    15 16 17|24 25 26|33 34 35|42 43 44
             45 46 47
             48 49 50
             51 52 53
*/
class Cube {
    static moveTable = {
        " ": [ 0,  1,  2,  3,  4,  5,  6,  7,  8,   9, 10, 11, 12, 13, 14, 15, 16, 17,  18, 19, 20, 21, 22, 23, 24, 25, 26,  27, 28, 29, 30, 31, 32, 33, 34, 35,  36, 37, 38, 39, 40, 41, 42, 43, 44,  45, 46, 47, 48, 49, 50, 51, 52, 53],
        "F": [ 0,  1,  2,  3,  4,  5, 17, 14, 11,   9, 10, 45, 12, 13, 46, 15, 16, 47,  24, 21, 18, 25, 22, 19, 26, 23, 20,   6, 28, 29,  7, 31, 32,  8, 34, 35,  36, 37, 38, 39, 40, 41, 42, 43, 44,  33, 30, 27, 48, 49, 50, 51, 52, 53],
        "B": [29, 32, 35,  3,  4,  5,  6,  7,  8,   2, 10, 11,  1, 13, 14,  0, 16, 17,  18, 19, 20, 21, 22, 23, 24, 25, 26,  27, 28, 53, 30, 31, 52, 33, 34, 51,  42, 39, 36, 43, 40, 37, 44, 41, 38,  45, 46, 47, 48, 49, 50,  9, 12, 15],
        "R": [ 0,  1, 20,  3,  4, 23,  6,  7, 26,   9, 10, 11, 12, 13, 14, 15, 16, 17,  18, 19, 47, 21, 22, 50, 24, 25, 53,  33, 30, 27, 34, 31, 28, 35, 32, 29,   8, 37, 38,  5, 40, 41,  2, 43, 44,  45, 46, 42, 48, 49, 39, 51, 52, 36],
        "L": [44,  1,  2, 41,  4,  5, 38,  7,  8,  15, 12,  9, 16, 13, 10, 17, 14, 11,   0, 19, 20,  3, 22, 23,  6, 25, 26,  27, 28, 29, 30, 31, 32, 33, 34, 35,  36, 37, 51, 39, 40, 48, 42, 43, 45,  18, 46, 47, 21, 49, 50, 24, 52, 53],
        "U": [ 6,  3,  0,  7,  4,  1,  8,  5,  2,  18, 19, 20, 12, 13, 14, 15, 16, 17,  27, 28, 29, 21, 22, 23, 24, 25, 26,  36, 37, 38, 30, 31, 32, 33, 34, 35,   9, 10, 11, 39, 40, 41, 42, 43, 44,  45, 46, 47, 48, 49, 50, 51, 52, 53],
        "D": [ 0,  1,  2,  3,  4,  5,  6,  7,  8,   9, 10, 11, 12, 13, 14, 42, 43, 44,  18, 19, 20, 21, 22, 23, 15, 16, 17,  27, 28, 29, 30, 31, 32, 24, 25, 26,  36, 37, 38, 39, 40, 41, 33, 34, 35,  51, 48, 45, 52, 49, 46, 53, 50, 47],
        "M": [ 0, 43,  2,  3, 40,  5,  6, 37,  8,   9, 10, 11, 12, 13, 14, 15, 16, 17,  18,  1, 20, 21,  4, 23, 24,  7, 26,  27, 28, 29, 30, 31, 32, 33, 34, 35,  36, 52, 38, 39, 49, 41, 42, 46, 44,  45, 19, 47, 48, 22, 50, 51, 25, 53],
        "E": [ 0,  1,  2,  3,  4,  5,  6,  7,  8,   9, 10, 11, 39, 40, 41, 15, 16, 17,  18, 19, 20, 12, 13, 14, 24, 25, 26,  27, 28, 29, 21, 22, 23, 33, 34, 35,  36, 37, 38, 30, 31, 32, 42, 43, 44,  45, 46, 47, 48, 49, 50, 51, 52, 53],
        "S": [ 0,  1,  2, 16, 13, 10,  6,  7,  8,   9, 48, 11, 12, 49, 14, 15, 50, 17,  18, 19, 20, 21, 22, 23, 24, 25, 26,  27,  3, 29, 30,  4, 32, 33,  5, 35,  36, 37, 38, 39, 40, 41, 42, 43, 44,  45, 46, 47, 34, 31, 28, 51, 52, 53],
    };

    static composite(T) {
        const S = Array(54);
        for (let i=0; i<54; i++) {
            S[i] = i;
        }

        for (let t of T) {
            const P = [...S];
            for (let i=0; i<54; i++) {
                S[i] = P[t[i]];
            }
        }

        return S;
    }

    static {
        const T = this.moveTable;
        for (let m of ["F", "B", "R", "L", "U", "D", "M", "E", "S"]) {
            T[m+"2"] = Cube.composite([T[m], T[m]]);
            T[m+"'"] = Cube.composite([T[m], T[m+"2"]]);
        }

        T["x"] = Cube.composite([T["R"], T["M'"], T["L'"]]);
        T["y"] = Cube.composite([T["U"], T["E'"], T["D'"]]);
        T["z"] = Cube.composite([T["F"], T["S"], T["B'"]]);

        for (let m of ["x", "y", "z"]) {
            T[m+"2"] = Cube.composite([T[m], T[m]]);
            T[m+"'"] = Cube.composite([T[m], T[m+"2"]]);
        }
    }

    // 1つのピースを構成するステッカー番号の組(面の文字は "ULFRBD"[i/9|0])。
    static CORNER_STICKERS = [
        [ 0,  9, 38], [ 2, 29, 36], [ 6, 11, 18], [ 8, 20, 27],
        [15, 44, 51], [17, 24, 45], [26, 33, 47], [35, 42, 53],
    ];
    static EDGE_STICKERS = [
        [ 1, 37], [ 3, 10], [ 5, 28], [ 7, 19],
        [12, 41], [14, 21], [23, 30], [32, 39],
        [16, 48], [25, 46], [34, 50], [43, 52],
    ];

    // move(m0), move(m1) をした後の i 番目のステッカーは、元の状態の R[i] 番目にある。
    static rotCache = new Map();
    static rot(m0, m1=" ") {
        const key = m0+"|"+m1;
        let R = Cube.rotCache.get(key);
        if (!R) {
            R = Cube.composite([Cube.moveTable[m0], Cube.moveTable[m1]]);
            Cube.rotCache.set(key, R);
        }
        return R;
    }
    static DR_ROT = {"U/D": " ", "F/B": "x", "R/L": "z"};
    static EO_ROT = {"F/B": " ", "R/L": "y", "U/D": "x"};
    static AR_ROT = {
        "F/BU/D": [" ", " "],
        "F/BR/L": ["z", " "],
        "R/LF/B": ["y", "z"],
        "R/LU/D": ["y", " "],
        "U/DR/L": ["x", "z"],
        "U/DF/B": ["x", " "],
    };
    static EO_EDGES = [
        [ 1, 37], [ 5, 28], [ 7, 19], [ 3, 10],
        [21, 14], [23, 30], [39, 32], [41, 12],
        [46, 25], [50, 34], [52, 43], [48, 16],
    ];
    static DR_CORNERS = [
        [ 0,  9, 38], [ 2, 36, 29], [ 8, 27, 20], [ 6, 18, 11],
        [45, 17, 24], [47, 26, 33], [53, 35, 42], [51, 44, 15],
    ];
    static DR_EDGES = [1, 5, 7, 3, 21, 23, 39, 41, 46, 50, 52, 48];

    constructor() {
        this.C = Array(54);
        for (let i=0; i<54; i++) {
            this.C[i] = "ULFRBD"[i/9|0];
        }

        this.tmp = Array(54);
        this.history = [];
    }

    move(m) {
        for (let i=0; i<54; i++) {
            this.tmp[i] = this.C[i];
        }
        for (let i=0; i<54; i++) {
            this.C[i] = this.tmp[Cube.moveTable[m][i]];
        }

        this.history.push(m);
    }

    // 手順を軽量に適用できるテーブルを作成する。
    static makeTable(moves) {
        const A = [];
        for (let m of moves) {
            A.push(Cube.moveTable[m]);
        }
        return Cube.composite(A);
    }

    // makeTable で作成したテーブルを適用。
    moveTable(T) {
        for (let i=0; i<54; i++) {
            this.tmp[i] = this.C[i];
        }
        for (let i=0; i<54; i++) {
            this.C[i] = this.tmp[T[i]];
        }
    }

    undo() {
        const m = reverse(this.history.pop());

        for (let i=0; i<54; i++) {
            this.tmp[i] = this.C[i];
        }
        for (let i=0; i<54; i++) {
            this.C[i] = this.tmp[Cube.moveTable[m][i]];
        }
    }

    toString() {
        const C = this.C;
        return `   ${C[ 0]}${C[ 1]}${C[ 2]}
   ${C[ 3]}${C[ 4]}${C[ 5]}
   ${C[ 6]}${C[ 7]}${C[ 8]}
${C[ 9]}${C[10]}${C[11]}${C[18]}${C[19]}${C[20]}${C[27]}${C[28]}${C[29]}${C[36]}${C[37]}${C[38]}
${C[12]}${C[13]}${C[14]}${C[21]}${C[22]}${C[23]}${C[30]}${C[31]}${C[32]}${C[39]}${C[40]}${C[41]}
${C[15]}${C[16]}${C[17]}${C[24]}${C[25]}${C[26]}${C[33]}${C[34]}${C[35]}${C[42]}${C[43]}${C[44]}
   ${C[45]}${C[46]}${C[47]}
   ${C[48]}${C[49]}${C[50]}
   ${C[51]}${C[52]}${C[53]}
`;
    }

    eoBadEdge(axis) {
        const R = Cube.rot(Cube.EO_ROT[axis]);
        const C = this.C;
        const r = C[R[31]], l = C[R[13]], u = C[R[4]], d = C[R[49]];
        let n = 0;
        for (let e of Cube.EO_EDGES) {
            const a = C[R[e[0]]], b = C[R[e[1]]];
            if (a==r || a==l || b==u || b==d) {
                n++;
            }
        }
        return n;
    }

    drBadCorner(axis) {
        const R = Cube.rot(Cube.DR_ROT[axis]);
        const C = this.C;
        const u = C[R[4]], d = C[R[49]];
        let n = 0;
        for (let c of [ 0,  2,  8,  6, 45, 47, 53, 51]) {
            const x = C[R[c]];
            if (x!=u && x!=d) {
                n++;
            }
        }
        return n;
    }

    drBadEdge(axis) {
        const R = Cube.rot(Cube.DR_ROT[axis]);
        const C = this.C;
        const u = C[R[4]], d = C[R[49]];
        let n = 0;
        for (let e of [ 1,  5,  7,  3, 46, 50, 52, 48]) {
            const x = C[R[e]];
            if (x!=u && x!=d) {
                n++;
            }
        }
        for (let e of [21, 14, 23, 30, 39, 32, 41, 12]) {
            const x = C[R[e]];
            if (x==u || x==d) {
                n++;
            }
        }
        return n;
    }

    // https://shota-cube.hatenablog.com/entry/2024/06/18/170250
    arBadCorner(eoAxis, drAxis) {
        const moves = Cube.AR_ROT[eoAxis+drAxis];
        const R = Cube.rot(moves[0], moves[1]);
        const C = this.C;
        const u = C[R[4]], d = C[R[49]];
        let n = 0;
        for (let c of [ 9, 11, 15, 17, 27, 29, 33, 35]) {
            const x = C[R[c]];
            if (x==u || x==d) {
                n++;
            }
        }
        return n;
    }

    arBadEdge(eoAxis, drAxis) {
        const moves = Cube.AR_ROT[eoAxis+drAxis];
        const R = Cube.rot(moves[0], moves[1]);
        const C = this.C;
        const u = C[R[4]], d = C[R[49]];
        let n = 0;
        for (let e of [ 1,  7, 46, 52]) {
            const x = C[R[e]];
            if (x!=u && x!=d) {
                n++;
            }
        }
        return n;
    }

    // DR面(axis)のbad edgeとbad cornerのペア数を数える。
    // 回転を使わず、ステッカーの位置(面の文字)と色だけで判定する。状態は変更しない。
    //   bad edge  : DR面にあるエッジ8個(例: U/DならUF,UL,UB,UR,DF,DL,DB,DR)のうち、
    //               DR面側のステッカーがDR色でないもの。赤道エッジは対象外。
    //   bad corner: DR面側のステッカーがDR色でないコーナー。DR色が乗っている面をXとし、
    //               名前を「X + 残り2面」で表す(例: RFU = UFR位置でR面にDR色)。
    //   ペア      : bad cornerの「残り2面」と同じ位置のエッジがbadなもの
    //               (例: UF + RFU, UF + LFU, UL + FUL, ...)。
    drPairCount(axis) {
        const dr = {"U/D": "UD", "F/B": "FB", "R/L": "RL"}[axis];
        const face = i => "ULFRBD"[i/9|0];

        const badEdges = new Set();
        for (const e of Cube.EDGE_STICKERS) {
            const onDr = e.find(i => dr.includes(face(i)));
            if (onDr!==undefined && !dr.includes(this.C[onDr])) {
                badEdges.add(e.map(face).sort().join(""));
            }
        }

        let n = 0;
        for (const c of Cube.CORNER_STICKERS) {
            const onDr = c.find(i => dr.includes(face(i)));
            if (dr.includes(this.C[onDr])) {
                continue;
            }
            const x = c.find(i => dr.includes(this.C[i]));
            const edge = c.filter(i => i!=x).map(face).sort().join("");
            if (badEdges.has(edge)) {
                n++;
            }
        }
        return n;
    }

    htrBadCorner(axis) {
        const R = Cube.rot(Cube.DR_ROT[axis]);
        const C = this.C;
        const f = C[R[22]], b = C[R[40]];
        let n = 0;
        for (let c of [18, 20, 24, 26, 36, 38, 42, 44]) {
            const x = C[R[c]];
            if (x!=f && x!=b) {
                n++;
            }
        }
        return n;
    }

    htrBadEdge(axis) {
        const R = Cube.rot(Cube.DR_ROT[axis]);
        const C = this.C;
        const f = C[R[22]], b = C[R[40]], l = C[R[13]], r = C[R[31]];
        let n = 0;
        for (let e of [19, 25, 37, 43]) {
            const x = C[R[e]];
            if (x!=f && x!=b) {
                n++;
            }
        }
        for (let e of [10, 16, 28, 34]) {
            const x = C[R[e]];
            if (x!=l && x!=r) {
                n++;
            }
        }
        return n;
    }

    // [hyperParity, htrSubset]
    hyperParity(axis) {
        this.move({"U/D": " ", "F/B": "x", "R/L": "z"}[axis]);

        function extractUD(C) {
            let ud = "";
            for (let c of [ 0,  2,  8,  6, 51, 53, 47, 45]) {
                if (C[c]==C[4]) {
                    ud += "o";
                } else {
                    ud += "x";
                }
            }
            return ud;
        }

        function extractFB(C) {
            let fb = "";
            for (let c of [38, 36, 20, 18, 44, 42, 26, 24]) {
                if (C[c]==C[22] || C[c]==C[40]) {
                    fb += "o";
                } else {
                    fb += "x";
                }
            }
            return fb;
        }

        const ud = extractUD(this.C);
        let n = 0;
        for (let i=0; i<4; i++) {
            if (ud[i]=="o") {
                n++;
            }
        }
        let udPattern = "";
        if (n==0 || n==4) {
            udPattern = "Solved";
        } else if (n==1 || n==3) {
            // Bars or Bar/Slash
            let u = -1;
            for (let i=0; i<4; i++) {
                if (ud[i]!=ud[(i+3)%4] && ud[i]!=ud[(i+1)%4]) {
                    u = i;
                }
            }

            let d = -1;
            for (let i=0; i<4; i++) {
                if (ud[i+4]!=ud[(i+3)%4+4] && ud[i+4]!=ud[(i+1)%4+4]) {
                    d = i;
                }
            }

            if ((u-d+4)%4==1 || (u-d+4)%4==3) {
                udPattern = "Bars";
            } else {
                udPattern = "Bar/Slash";
            }
        } else {
            // Slashes or Solved or Bars or Bar/Slash
            function f(F) {
                if (F[0]==F[1]) {return "bar1";}
                if (F[0]==F[3]) {return "bar2";}
                if (F[0]==F[2]) {return "slash";}
            }

            const u = f(ud.substring(0, 4));
            const d = f(ud.substring(4, 8));
            if (u=="slash" && d=="slash") {
                if (ud[0]==ud[4]) {
                    udPattern = "Solved";
                } else {
                    udPattern = "Slashes";
                }
            }
            if (u=="bar1" && d=="bar1" || u=="bar2" && d=="bar2") {
                udPattern = "Solved";
            }
            if (u=="bar1" && d=="bar2" || u=="bar2" && d=="bar1") {
                udPattern = "Bars";
            }
            if (u.substring(0, 3)=="bar" && d=="slash" || u=="slash" && d.substring(0, 3)=="bar") {
                udPattern = "Bar/Slash";
            }
        }

        const fb = extractFB(this.C);
        n = 0;
        for (let x of fb) {
            if (x=="o") {
                n++;
            }
        }
        let fbPattern;
        if (n==0 || n==8) {
            fbPattern = "Solved";
        }
        if (n==2 || n==6) {
            fbPattern = "One Bar";
        }
        if (n==4) {
            let n2 = 0;
            for (let i=0; i<4; i++) {
                if (fb[i]=="o") {
                    n2++;
                }
            }
            if (n2==0 || n2==4) {
                fbPattern = "One Face";
            }
            if (n2==1 || n2==3) {
                fbPattern = "Bars";
            }
            if (n2==2) {
                if ((fb[0]==fb[1])==(fb[4]==fb[5])) {
                    fbPattern = "One Face";
                } else {
                    fbPattern = "Bars";
                }
            }
        }

        let add = "";
        if (udPattern=="Solved" && fbPattern=="One Face") {
            let n = 0;
            for (let i=0; i<8; i++) {
                if (ud[i]=="o" && fb[i]=="o") {
                    n++;
                }
            }
            if (n==0 || n==4) {
                add = " (ST1)";
            } else if (n==2) {
                add = " (ST2)";
            } else {
                throw "error";
            }
        }
        if (udPattern=="Bars" && fbPattern=="Bars") {
            let n = 0;
            for (let i=0; i<8; i++) {
                if (ud[i]=="o" && fb[i]=="o") {
                    n++;
                }
            }
            if (n==0 || n==4) {
                add = " (BB2)";
            } else if (n==2) {
                for (let m of [" ", "F2", "R2"]) {
                    this.move(m);
                    const ud2 = extractUD(this.C);
                    const fb2 = extractFB(this.C);
                    this.undo();

                    let nud = 0;
                    let nfb = 0;
                    for (let i=0; i<4; i++) {
                        if (ud2[i]=="o") {
                            nud++;
                        }
                        if (fb2[i]=="o") {
                            nfb++;
                        }
                    }
                    if (nud==2) {
                        if (nfb==2) {
                            add = " (BB1)";
                        } else {
                            add = " (BB3)";
                        }
                        break;
                    }
                }
                if (add=="") {
                    throw "error";
                }
            } else {
                throw "error";
            }
        }
        if (udPattern=="Bar/Slash" && fbPattern=="One Bar") {
            // ランダムに回せば良いだろう。
            function rand(n) {
                const r = Math.random()*n|0;
                if (r<0 || n<=r) {
                    r = 0;
                }
                return r;
            }
            let mn = 0;
            for (let i=0; i<9999; i++) {
                this.move(["U2", "F2", "B2", "L2", "R2"][rand(5)])
                mn++;

                const ud2 = extractUD(this.C);
                let n = 0;
                for (let i=0; i<4; i++) {
                    if (ud2[i]=="o") {
                        n++;
                    }
                }
                const fb2 = extractFB(this.C);
                if (fb2[0]==fb2[1] && fb2[2]==fb2[3] && fb2[0]!=fb2[3] && n==2) {
                    if (ud2[0]==ud2[1] || ud2[4]==ud2[5]) {
                        add = " (BS1)";
                    } else {
                        add = " (BS2)";
                    }
                    break;
                }
            }
            if (add=="") {
                throw "error";
            }
            for (let i=0; i<mn; i++) {
                this.undo();
            }
        }

        const hyper = `${udPattern}+${fbPattern}${add}`;

        const CI = [
            [ 0,  9, 38], [ 2, 36, 29], [ 6, 18, 11], [ 8, 27, 20],
            [45, 17, 24], [47, 26, 33], [51, 44, 15], [53, 35, 42],
        ];

        const init = new Cube();
        init.move({"U/D": " ", "F/B": "x", "R/L": "z"}[axis]);
        const P = new Array(8);
        for (let i=0; i<8; i++) {
            for (let j=0; j<8; j++) {
                let ok = true;
                for (let k=0; k<3; k++) {
                    if (this.C[CI[i][k]]!=init.C[CI[j][k]]) {
                        ok = false;
                    }
                }
                if (ok) {
                    P[i] = j;
                    break;
                }
            }
        }

        let parity = 0;
        for (let i=0; i<8; i++) {
            for (let j=0; j<i; j++) {
                if (P[j]>P[i]) {
                    parity ^= 1;
                }
            }
        }

        let qt = -1;
        if (hyper=="Slashes+One Face"        && parity==0) {qt = 2;}
        if (hyper=="Slashes+One Face"        && parity==1) {qt = 1;}
        if (hyper=="Slashes+Bars"            && parity==0) {qt = 4;}
        if (hyper=="Slashes+Bars"            && parity==1) {qt = 3;}
        if (hyper=="Solved+Solved"           && parity==0) {qt = 0;}
        if (hyper=="Solved+Solved"           && parity==1) {qt = 3;}
        if (hyper=="Solved+One Face (ST1)"   && parity==0) {qt = 2;}
        if (hyper=="Solved+One Face (ST1)"   && parity==1) {qt = 1;}
        if (hyper=="Solved+One Face (ST2)"   && parity==0) {qt = 2;}
        if (hyper=="Solved+One Face (ST2)"   && parity==1) {qt = 3;}
        if (hyper=="Solved+Bars"             && parity==0) {qt = 2;}
        if (hyper=="Solved+Bars"             && parity==1) {qt = 3;}
        if (hyper=="Solved+One Bar"          && parity==0) {qt = 4;}
        if (hyper=="Solved+One Bar"          && parity==1) {qt = 5;}
        if (hyper=="Bars+Solved"             && parity==0) {qt = 4;}
        if (hyper=="Bars+Solved"             && parity==1) {qt = 3;}
        if (hyper=="Bars+One Face"           && parity==0) {qt = 4;}
        if (hyper=="Bars+One Face"           && parity==1) {qt = 1;}
        if (hyper=="Bars+Bars (BB1)"         && parity==0) {qt = 2;}
        if (hyper=="Bars+Bars (BB1)"         && parity==1) {qt = 3;}
        if (hyper=="Bars+Bars (BB2)"         && parity==0) {qt = 4;}
        if (hyper=="Bars+Bars (BB2)"         && parity==1) {qt = 3;}
        if (hyper=="Bars+Bars (BB3)"         && parity==0) {qt = 4;}
        if (hyper=="Bars+Bars (BB3)"         && parity==1) {qt = 5;}
        if (hyper=="Bars+One Bar"            && parity==0) {qt = 4;}
        if (hyper=="Bars+One Bar"            && parity==1) {qt = 3;}
        if (hyper=="Bar/Slash+One Face"      && parity==0) {qt = 4;}
        if (hyper=="Bar/Slash+One Face"      && parity==1) {qt = 3;}
        if (hyper=="Bar/Slash+Bars"          && parity==0) {qt = 2;}
        if (hyper=="Bar/Slash+Bars"          && parity==1) {qt = 5;}
        if (hyper=="Bar/Slash+One Bar (BS1)" && parity==0) {qt = 4;}
        if (hyper=="Bar/Slash+One Bar (BS1)" && parity==1) {qt = 3;}
        if (hyper=="Bar/Slash+One Bar (BS2)" && parity==0) {qt = 4;}
        if (hyper=="Bar/Slash+One Bar (BS2)" && parity==1) {qt = 5;}
        if (qt==-1) {
            throw "error";
        }

        const subset = {
            "Solved":   "0c",
            "One Face": "4a",
            "Bars":     "4b",
            "One Bar":  "2c",
        }[fbPattern]+qt;

        this.undo();

        return [hyper, subset];
    }

    isSolved() {
        for (let i=0; i<54; i++) {
            if (this.C[i]!="ULFRBD"[i/9|0]) {
                return false;
            }
        }
        return true;
    }

    // EOでの状態が同一ならば等しくなる文字列を返す。
    // 各エッジの向きが正しいかどうか。
    extractEO(axis) {
        this.move({"F/B": " ", "R/L": "y", "U/D": "x"}[axis]);

        let s = ""
        for (let e of [
            [ 1, 37], [ 5, 28], [ 7, 19], [ 3, 10],
            [21, 14], [23, 30], [39, 32], [41, 12],
            [46, 25], [50, 34], [52, 43], [48, 16],
        ]) {
            s += this.C[e[0]]==this.C[31] || this.C[e[0]]==this.C[13] || this.C[e[1]]==this.C[4] || this.C[e[1]]==this.C[49] ? "x" : "o";
        }

        this.undo();

        return s;
    }

    // extractEO と同じ情報を数値で返す(探索の高速化用)。'x' のエッジがビット1。
    extractEOKey(axis) {
        const R = Cube.rot(Cube.EO_ROT[axis]);
        const C = this.C;
        const r = C[R[31]], l = C[R[13]], u = C[R[4]], d = C[R[49]];
        let k = 0;
        const E = Cube.EO_EDGES;
        for (let i=0; i<12; i++) {
            const a = C[R[E[i][0]]], b = C[R[E[i][1]]];
            if (a==r || a==l || b==u || b==d) {
                k |= 1<<i;
            }
        }
        return k;
    }

    static eoKeyFromString(s) {
        let k = 0;
        for (let i=0; i<12; i++) {
            if (s[i]=="x") {
                k |= 1<<i;
            }
        }
        return k;
    }

    // extractEO の返り値が eo になるような状態にする。
    unextractEO(eo) {
        this.setCenter();

        const I = [
            [ 1, 37], [ 5, 28], [ 7, 19], [ 3, 10],
            [21, 14], [23, 30], [39, 32], [41, 12],
            [46, 25], [50, 34], [52, 43], [48, 16],
        ];
        const F = [
            "UB", "UR", "UF", "UL",
            "FL", "FR", "BR", "BL",
            "DF", "DR", "DB", "DL",
        ];
        for (let i=0; i<12; i++) {
            if (eo[i]=="o") {
                this.C[I[i][0]] = F[i][0];
                this.C[I[i][1]] = F[i][1];
            } else {
                this.C[I[i][0]] = F[i][1];
                this.C[I[i][1]] = F[i][0];
            }
        }
    }

    // DRでの状態が同一ならば等しくなる文字列を返す。
    // エッジはU/Dエッジかどうか、コーナーはU/Dステッカーの位置。
    // DRはEOムーブのみで行うので、EO軸も受け取る。
    extractDR(eoAxis, drAxis) {
        const moves = {
            "F/BU/D": [" ", " "],
            "F/BR/L": ["z", " "],
            "R/LF/B": ["y", "z"],
            "R/LU/D": ["y", " "],
            "U/DR/L": ["x", "z"],
            "U/DF/B": ["x", " "],
        }[eoAxis+drAxis];
        this.move(moves[0]);
        this.move(moves[1]);

        let s = "";

        const E = [
             1,  5,  7,  3,
            21, 23, 39, 41,
            46, 50, 52, 48,
        ];
        for (let e of E) {
            if (this.C[e]==this.C[4] || this.C[e]==this.C[49]) {
                s += "o";
            } else {
                s += "x";
            }
        }

        const C = [
            [ 0,  9, 38], [ 2, 36, 29], [ 8, 27, 20], [ 6, 18, 11],
            [45, 17, 24], [47, 26, 33], [53, 35, 42], [51, 44, 15],
        ];
        for (let i=0; i<8; i++) {
            for (let j=0; j<3; j++) {
                if (this.C[C[i][j]]==this.C[4] || this.C[C[i][j]]==this.C[49]) {
                    s += "012"[j];
                }
            }
        }

        this.undo();
        this.undo();

        return s;
    }

    // extractDR と同じ情報を数値で返す(探索の高速化用)。
    extractDRKey(eoAxis, drAxis) {
        const moves = Cube.AR_ROT[eoAxis+drAxis];
        const R = Cube.rot(moves[0], moves[1]);
        const C = this.C;
        const u = C[R[4]], d = C[R[49]];
        let edges = 0;
        const E = Cube.DR_EDGES;
        for (let i=0; i<12; i++) {
            const x = C[R[E[i]]];
            if (x==u || x==d) {
                edges |= 1<<i;
            }
        }
        let corners = 0;
        const CI = Cube.DR_CORNERS;
        for (let i=7; i>=0; i--) {
            let digit = 0;
            for (let j=0; j<3; j++) {
                const x = C[R[CI[i][j]]];
                if (x==u || x==d) {
                    digit = j;
                }
            }
            corners = corners*3+digit;
        }
        return edges*6561+corners;
    }

    static drKeyFromString(s) {
        let edges = 0;
        for (let i=0; i<12; i++) {
            if (s[i]=="o") {
                edges |= 1<<i;
            }
        }
        let corners = 0;
        for (let i=7; i>=0; i--) {
            corners = corners*3+(+s[12+i]);
        }
        return edges*6561+corners;
    }

     // extractDR の返り値が finish になるような状態にする。
    unextractDR(dr) {
        for (let i=0; i<54; i++) {
            this.C[i] = "F";
        }
        this.setCenter();

        const E = [
            1,  5,  7,  3,
           21, 23, 39, 41,
           46, 50, 52, 48,
       ];
        for (let i=0; i<12; i++) {
            if (dr[i]=="o") {
                this.C[E[i]] = this.C[4];
            }
        }

        const C = [
            [ 0,  9, 38], [ 2, 36, 29], [ 8, 27, 20], [ 6, 18, 11],
            [45, 17, 24], [47, 26, 33], [53, 35, 42], [51, 44, 15],
        ];
        for (let i=0; i<8; i++) {
            this.C[C[i][+dr[12+i]]] = this.C[4];
        }
    }

    setCenter() {
        this.C[ 4] = "U";
        this.C[13] = "L";
        this.C[22] = "F";
        this.C[31] = "R";
        this.C[40] = "B";
        this.C[49] = "D";
    }
};

function perm2index8(P) {
    let index = 0;
    for (let i=0; i<8; i++) {
        let x = P[i];
        for (let j=0; j<i; j++) {
            if (P[j]<P[i]) {
                x--;
            }
        }
        index = index*(8-i)+x;
    }
    return index;
}

function index2perm8(index) {
    const P = Array(8);
    for (let i=7; i>=0; i--) {
        P[i] = index%(8-i);
        index = index/(8-i)|0;
        for (let j=i+1; j<8; j++) {
            if (P[j]>=P[i]) {
                P[j]++;
            }
        }
    }
    return P;
}

function perm2index4(P) {
    let index = 0;
    for (let i=0; i<4; i++) {
        let x = P[i];
        for (let j=0; j<i; j++) {
            if (P[j]<P[i]) {
                x--;
            }
        }
        index = index*(4-i)+x;
    }
    return index;
}

function index2perm4(index) {
    const P = Array(4);
    for (let i=3; i>=0; i--) {
        P[i] = index%(4-i);
        index = index/(4-i)|0;
        for (let j=i+1; j<4; j++) {
            if (P[j]>=P[i]) {
                P[j]++;
            }
        }
    }
    return P;
}

// ピースの位置のみを持つ軽量版。
class Cube2 {
    static cornerTable = {};
    static edge1Table = {};
    static edge2Table = {};

    static {
        /*
                  0  8  1
                  9  U 10
                  2 11  3
         0  9  2| 2 11  3| 3 10  1| 1  8  0
        16  L 17|17  F 18|18  R 19|19  B 16
         6 13  4| 4 12  5| 5 14  7| 7 15  6
                  4 12  5
                 13  D 14
                  6 15  7
        */
        const T = {
            " ": [ 0,  1,  2,  3,   4,  5,  6,  7,   8,  9, 10, 11,  12, 13, 14, 15,  16, 17, 18, 19],
            "F": [ 0,  1,  4,  2,   5,  3,  6,  7,   8,  9, 10, 17,  18, 13, 14, 15,  16, 12, 11, 19],
            "B": [ 1,  7,  2,  3,   4,  5,  0,  6,  19,  9, 10, 11,  12, 13, 14, 16,   8, 17, 18, 15],
            "R": [ 0,  3,  2,  5,   4,  7,  6,  1,   8,  9, 18, 11,  12, 13, 19, 15,  16, 17, 14, 10],
            "L": [ 6,  1,  0,  3,   2,  5,  4,  7,   8, 16, 10, 11,  12, 17, 14, 15,  13,  9, 18, 19],
            "U": [ 2,  0,  3,  1,   4,  5,  6,  7,   9, 11,  8, 10,  12, 13, 14, 15,  16, 17, 18, 19],
            "D": [ 0,  1,  2,  3,   6,  4,  7,  5,   8,  9, 10, 11,  13, 15, 12, 14,  16, 17, 18, 19],
            "M": [ 0,  1,  2,  3,   4,  5,  6,  7,  15,  9, 10,  8,  11, 13, 14, 12,  16, 17, 18, 19],
            "E": [ 0,  1,  2,  3,   4,  5,  6,  7,   8,  9, 10, 11,  12, 13, 14, 15,  19, 16, 17, 18],
            "S": [ 0,  1,  2,  3,   4,  5,  6,  7,   8, 13,  9, 11,  12, 14, 10, 15,  16, 17, 18, 19],
        };

        function composite(T) {
            const S = Array(20);
            for (let i=0; i<20; i++) {
                S[i] = i;
            }

            for (let t of T) {
                const P = [...S];
                for (let i=0; i<20; i++) {
                    S[i] = P[t[i]];
                }
            }

            return S;
        }

        for (let m of ["F", "B", "R", "L", "U", "D"]) {
            T[m+"2"] = composite([T[m], T[m]]);
            T[m+"'"] = composite([T[m], T[m+"2"]]);
        }

        for (let m1 of "FBRLUD") {
            for (let m2 of ["", "2", "'"]) {
                if (m1!="U" && m1!="D" && m2!="2") {
                    continue;
                }

                const m = m1+m2;

                Cube2.cornerTable[m] = Array(40320);
                Cube2.edge1Table[m] = Array(40320);

                for (let p=0; p<40320; p++) {
                    const CT = index2perm8(p);
                    const E1T = index2perm8(p);
                    const C1 = Array(16);
                    for (let i=0; i<8; i++) {
                        C1[i] = CT[i];
                    }
                    for (let i=0; i<8; i++) {
                        C1[i+8] = E1T[i]+8;
                    }

                    const C2 = Array(16);
                    for (let i=0; i<16; i++) {
                        C2[i] = C1[T[m][i]];
                    }

                    for (let i=0; i<8; i++) {
                        CT[i] = C2[i];
                    }
                    for (let i=0; i<8; i++) {
                        E1T[i] = C2[i+8]-8;
                    }

                    Cube2.cornerTable[m][p] = perm2index8(CT);
                    Cube2.edge1Table[m][p] = perm2index8(E1T);
                }

                Cube2.edge2Table[m] = Array(24);

                for (let p=0; p<24; p++) {
                    const E2T = index2perm4(p);
                    const C1 = Array(20);
                    for (let i=0; i<4; i++) {
                        C1[i+16] = E2T[i]+16;
                    }

                    const C2 = Array(20);
                    for (let i=16; i<20; i++) {
                        C2[i] = C1[T[m][i]];
                    }

                    for (let i=0; i<4; i++) {
                        E2T[i] = C2[i+16]-16;
                    }

                    Cube2.edge2Table[m][p] = perm2index4(E2T);
                }
            }
        }
    }

    constructor(cube) {
        if (cube) {
            // cube のU/D軸DRが完了していることが前提。
            const CI = [
                [ 0,  9, 38], [ 2, 36, 29], [ 6, 18, 11], [ 8, 27, 20],
                [45, 17, 24], [47, 26, 33], [51, 44, 15], [53, 35, 42],
            ];
            const CF = {
                "ULB": 0, "UBR": 1, "UFL": 2, "URF": 3,
                "DLF": 4, "DFR": 5, "DBL": 6, "DRB": 7,
            };
            const C = Array(8);
            for (let i=0; i<8; i++) {
                const f = cube.C[CI[i][0]]+cube.C[CI[i][1]]+cube.C[CI[i][2]];
                C[i] = CF[f];
            }
            this.C = perm2index8(C);

            const E1I = [
                [ 1, 37], [ 3, 10], [ 5, 28], [ 7, 19],
                [46, 25], [48, 16], [50, 34], [52, 43],
            ];
            const E1F = {
                "UB": 0, "UL": 1, "UR": 2, "UF": 3,
                "DF": 4, "DL": 5, "DR": 6, "DB": 7,
            };
            const E1 = Array(8);
            for (let i=0; i<8; i++) {
                const f = cube.C[E1I[i][0]]+cube.C[E1I[i][1]];
                E1[i] = E1F[f];
            }
            this.E1 = perm2index8(E1);

            const E2I = [
                [41, 12], [21, 14], [23, 30], [39, 32],
            ];
            const E2F = {
                "BL": 0, "FL": 1, "FR": 2, "BR": 3,
            };
            const E2 = Array(4);
            for (let i=0; i<4; i++) {
                const f = cube.C[E2I[i][0]]+cube.C[E2I[i][1]];
                E2[i] = E2F[f];
            }
            this.E2 = perm2index4(E2);
        } else {
            this.C = 0;
            this.E1 = 0;
            this.E2 = 0;
        }

        this.history = [];
    }

    move(m) {
        this.C = Cube2.cornerTable[m][this.C];
        this.E1 = Cube2.edge1Table[m][this.E1];
        this.E2 = Cube2.edge2Table[m][this.E2];

        this.history.push(m);
    }

    undo() {
        const m = reverse(this.history.pop());

        this.C = Cube2.cornerTable[m][this.C];
        this.E1 = Cube2.edge1Table[m][this.E1];
        this.E2 = Cube2.edge2Table[m][this.E2];
    }

    isSolved() {
        return this.C==0 && this.E1==0 && this.E2==0;
    }

    // finishでの状態が同一ならば等しくなる値を返す。
    extractFinish() {
        return ""+this.C+"_"+this.E1+"_"+this.E2;
    }

    // extractFinish の返り値が finish になるような状態にする。
    unextractFinish(finish) {
        [this.C, this.E1, this.E2] = finish.split("_").map(x=>+x);
    }

    extractFinishCorner() {
        // E層のパリティも追加。
        const eParity = [
            0, 1, 1, 0, 0, 1,
            1, 0, 0, 1, 1, 0,
            0, 1, 1, 0, 0, 1,
            1, 0, 0, 1, 1, 0,
        ];
        return this.C<<1|eParity[this.E2];
    }

    unextractFinishCorner(corner) {
        this.C = corner>>1;
        this.E2 = corner&1;
    }
};

// x.inverse と x.normal を文字列化。
function movesString(x) {
    let s = "";
    if (x.inverse.length>0) {
        s += `(${this.inverse.join(" ")})`;
    }
    if (this.normal.length>0) {
        if (s!="") {
            s += " ";
        }
        s += `${this.normal.join(" ")}`;
    }
    return s;
}

class EO {
    static id = 0;

    constructor(scramble, axis, normal, inverse) {
        this.id = ""+EO.id;
        EO.id++;

        this.axis = axis;
        this.normal = [...normal];
        this.inverse = [...inverse];

        this.moves = normal.length+inverse.length;

        const cube = new Cube();
        for (let m of reverse(inverse)) {
            cube.move(m);
        }
        for (let m of scramble) {
            cube.move(m);
        }
        for (let m of normal) {
            cube.move(m);
        }

        this.DRmUD = axis=="F/B" || axis=="R/L" ? `${cube.drBadEdge("U/D")}e${cube.drBadCorner("U/D")}c` : "";
        this.DRmFB = axis=="R/L" || axis=="U/D" ? `${cube.drBadEdge("F/B")}e${cube.drBadCorner("F/B")}c` : "";
        this.DRmRL = axis=="U/D" || axis=="F/B" ? `${cube.drBadEdge("R/L")}e${cube.drBadCorner("R/L")}c` : "";

        // Bad edge数の変化を記録する。
        //  どの値も「スクランブルに、そこまでの手を当てた盤面」の bad edge 数。
        //  inverse 側の手はスクランブルの前に置く手(premove)として当てる。
        //  始め = スクランブルのまま → inverse 側の手(1手ずつ premove に足す)→ normal 側の手。
        //  EO 軸の quarter turn だけが bad edge 数を変えるので、その直後だけを記録する。
        //  (以前は inverse 側の手を、スクランブルの前の「そろった盤面」に当てた値を記録していたため、
        //   最初の値がスクランブルと関係ない数になり、4 → 6 → 0 のようになっていた)
        {
            const isAxisQT = m => (m[0]==axis[0] || m[0]==axis[2]) && m[m.length-1] != "2";
            const countAt = (pre, nor) => {
                const c = new Cube();
                for (const m of reverse(pre)) c.move(m);
                for (const m of scramble) c.move(m);
                for (const m of nor) c.move(m);
                return c.eoBadEdge(axis);
            };
            const progression = [countAt([], [])];
            for (let j=0; j<inverse.length; j++) {
                if (isAxisQT(inverse[j])) progression.push(countAt(inverse.slice(0, j+1), []));
            }
            for (let j=0; j<normal.length; j++) {
                if (isAxisQT(normal[j])) progression.push(countAt(inverse, normal.slice(0, j+1)));
            }
            this.badEdgeProgression = progression;
        }
    }

    toString() {
        let s = movesString(this);
        s += `${s==""?"":" "}// EO (${this.axis} (`;
        if (this.DRmUD!="") {
            s += `, DR-${this.DRmUD} (U/D)`;
        }
        if (this.DRmFB!="") {
            s += `, DR-${this.DRmFB} (F/B)`;
        }
        if (this.DRmRL!="") {
            s += `, DR-${this.DRmRL} (R/L)`;
        }
        s += `) (${this.moves}/${this.moves})`;
        return s;
    }

    // inverse の最後の動きの取得。
    firstMove() {
        if (this.inverse.length>0) {
            return this.inverse[this.inverse.length-1];
        } else {
            return "";
        }
    }

    // normal の最後の動きを取得。
    lastMove() {
        if (this.normal.length>0) {
            return this.normal[this.normal.length-1];
        } else {
            return "";
        }
    }
};

const eoTable = new Map();
{
    const cube = new Cube();

    eoTable.set(Cube.eoKeyFromString(cube.extractEO("F/B")), 0);
    let P = [cube.extractEO("F/B")];

    for (let d=1; d<=7; d++) {
        const P2 = [];

        for (let eo of P) {
            cube.unextractEO(eo);

            for (let m of [
                "F", "F2", "F'",
                "B", "B2", "B'",
                "R", "R2", "R'",
                "L", "L2", "L'",
                "U", "U2", "U'",
                "D", "D2", "D'",
            ]) {
                cube.move(m);

                const eo2 = cube.extractEO("F/B");
                const k2 = Cube.eoKeyFromString(eo2);
                if (!eoTable.has(k2)) {
                    eoTable.set(k2, d);
                    P2.push(eo2);
                }

                cube.undo();
            }
        }

        P = P2;
    }

    console.log("EO table constructed:", eoTable.size);
}

function searchEO(scramble, maxDepth, niss, maxNum) {
    const scrambleTable = Cube.makeTable(scramble);
    const inverseTable = Cube.makeTable(reverse(scramble));

    const cube = new Cube();

    const moves = [
        "F", "F2", "F'",
        "B", "B2", "B'",
        "R", "R2", "R'",
        "L", "L2", "L'",
        "U", "U2", "U'",
        "D", "D2", "D'",
    ];

    const eos = [];
    const normal = [];
    const inverse = [];

    function f2(depth, maxDepthN, rev) {
        if (eos.length>=maxNum) {
            return;
        }

        if (depth==maxDepthN) {
            const first = inverse.length==0 ? "" : inverse[0];
            const last = normal.length==0 ? "" : normal[normal.length-1];

            for (let axis of ["F/B", "R/L", "U/D"]) {
                if (eos.length>=maxNum) {
                    return;
                }
                if ((first=="" || first==axis[0]+"'" || first==axis[2]+"'") &&
                    (last=="" || last==axis[0] || last==axis[2]) &&
                    cube.eoBadEdge(axis)==0) {
                    const eo = !rev ?
                        new EO(scramble, axis, normal, reverse(inverse)) :
                        new EO(scramble, axis, reverse(inverse), normal);
                    post({
                        type: "eo",
                        eo: eo,
                    });
                    eos.push(eo);
                }
            }
            return;
        }

        let h = 7;
        for (let axis of ["F/B", "R/L", "U/D"]) {
            h = Math.min(h, eoTable.get(cube.extractEOKey(axis)))
        }
        if (depth+h>maxDepthN) {
            return;
        }

        for (let m of moves) {
            if (normal.length>0) {
                const last = normal[normal.length-1];
                if (m[0]==last[0] ||
                    m[0]=="F" && last[0]=="B" ||
                    m[0]=="R" && last[0]=="L" ||
                    m[0]=="U" && last[0]=="D") {
                    continue;
                }
            }

            cube.move(m);
            normal.push(m);

            f2(depth+1, maxDepthN, rev);

            cube.undo();
            normal.pop();
        }
    }

    function f1(depth, maxDepthN, maxDepthI, rev) {
        if (eos.length>=maxNum) {
            return;
        }

        if (depth==maxDepthI) {
            if (!rev) {
                cube.moveTable(scrambleTable);
            } else {
                cube.moveTable(inverseTable);
            }

            f2(0, maxDepthN, rev)

            if (!rev) {
                cube.moveTable(inverseTable);
            } else {
                cube.moveTable(scrambleTable);
            }
            return;
        }

        for (let m of moves) {
            if (inverse.length>0) {
                const last = inverse[inverse.length-1];
                if (m[0]==last[0] ||
                    m[0]=="F" && last[0]=="B" ||
                    m[0]=="R" && last[0]=="L" ||
                    m[0]=="U" && last[0]=="D") {
                    continue;
                }
            }

            cube.move(m);
            inverse.push(m);

            f1(depth+1, maxDepthN, maxDepthI, rev);

            cube.undo();
            inverse.pop();
        }
    }

    for (let depth=0; depth<=maxDepth; depth++) {
        if (eos.length>=maxNum) {
            break;
        }
        post({
            type: "eo_depth",
            depth: depth,
        });
        for (let depthI=0; depthI<=depth; depthI++) {
            const depthN = depth-depthI;
            if (niss=="never" && depthI>0 ||
                niss=="before" && depthN>0 && depthI>0) {
                continue;
            }

            // ヒューリスティックを有効に使うため、inverseのほうが手数が多ければ、逆向きに探索。
            if (depthN>=depthI) {
                f1(0, depthN, depthI, false);
            } else {
                f1(0, depthI, depthN, true);
            }
        }
    }

    return eos;
}

class RZP {
    static id = 0;

    constructor(scramble, eo, axis, normal, inverse, skip) {
        this.id = ""+RZP.id;
        RZP.id++;

        this.eo = eo;
        this.axis = axis;
        this.normal = [...normal];
        this.inverse = [...inverse];
        this.skip = skip;

        this.moves = normal.length+inverse.length;
        if (normal.length>0 && eo.normal.length>0 &&
            normal[0][0]==eo.lastMove()[0]) {
            this.moves--;
        }
        if (inverse.length>0 && eo.inverse.length>0 &&
            inverse[0][0]==eo.firstMove()[0]) {
            this.moves--;
        }

        // normal側の状態: (inverse側の手を逆にして先に回す) -> スクランブル -> normal側の手
        const sequence = [
            ...reverse(inverse),
            ...reverse(eo.inverse),
            ...scramble,
            ...eo.normal,
            ...normal,
        ];
        const cube = new Cube();
        for (let m of sequence) {
            cube.move(m);
        }
        // inverse側の状態: 上の手順全体を逆にしたもの(逆スクランブル + 括弧内の手)
        const cubeInverse = new Cube();
        for (let m of reverse(sequence)) {
            cubeInverse.move(m);
        }

        this.DRm = `${cube.drBadEdge(axis)}e${cube.drBadCorner(axis)}c`;
        this.ARmNormal = `${cube.arBadEdge(eo.axis, axis)}e${cube.arBadCorner(eo.axis, axis)}c`;
        this.ARmInverse = `${cubeInverse.arBadEdge(eo.axis, axis)}e${cubeInverse.arBadCorner(eo.axis, axis)}c`;
        this.ARPairNormal = cube.drPairCount(axis);
        this.ARPairInverse = cubeInverse.drPairCount(axis);
    }

    toString() {
        let s = movesString(this);
        const infos = [
            this.axis,
            `DR-${this.DRm}`,
            `AR-${this.ARmNormal} (normal)`,
            `AR-${this.ARmInverse} (inverse)`,
        ];
        s += `${s==""?"":" "}// RZP (${infos.join(", ")})`;

        const n = this.normal.length+this.inverse.length;
        s += ` (${n}${this.moves-n!=0?this.moves-n:""}/${this.moves+this.eo.moves})`;
        return s;
    }

    // EO以前も含め、inverse の最後の動きの取得。
    firstMove() {
        if (this.inverse.length>0) {
            return this.inverse[this.inverse.length-1];
        } else {
            return this.eo.firstMove();
        }
    }

    // EO以前も含め、normal の最後の動きを取得。
    lastMove() {
        if (this.normal.length>0) {
            return this.normal[this.normal.length-1];
        } else {
            return this.eo.lastMove();
        }
    }

    // EO以前も含め、normalの長さを取得。
    // キャンセルは考慮しない。
    normalLength() {
        return this.normal.length+this.eo.normal.length;
    }

    // EO以前も含め、inverseの長さを取得。
    // キャンセルは考慮しない。
    inverseLength() {
        return this.inverse.length+this.eo.inverse.length;
    }
};

// DRが6手/7手以内に完成する確率のしきい値データ(スプレッドシート「DRM別 7手以内DR確率の到達ペア数」より)。
//   pairs[手数][しきい値%][DRM] = しきい値以上になる最小ペア数(null=どのペア数でも届かない)
//   arm[手数][しきい値%][DRM]   = [最小ペア数, そのペア数で届くARMの一覧] / null=届かない / "n"=ARMデータなし(0e0c)
const PROB_FILTER_DATA = {"pairs":{"7":{"10":{"0e0c":0,"0e2c":0,"0e3c":0,"0e4c":0,"0e5c":0,"0e6c":null,"0e7c":null,"0e8c":null,"2e0c":0,"2e2c":0,"2e3c":0,"2e4c":0,"2e5c":0,"2e6c":2,"2e7c":null,"2e8c":null,"4e0c":0,"4e2c":0,"4e3c":0,"4e4c":0,"4e5c":0,"4e6c":1,"4e7c":2,"4e8c":3,"6e0c":0,"6e2c":1,"6e3c":1,"6e4c":1,"6e5c":1,"6e6c":1,"6e7c":2,"6e8c":3,"8e0c":null,"8e2c":null,"8e3c":null,"8e4c":4,"8e5c":3,"8e6c":3,"8e7c":1,"8e8c":0},"20":{"0e0c":0,"0e2c":0,"0e3c":0,"0e4c":0,"0e5c":0,"0e6c":null,"0e7c":null,"0e8c":null,"2e0c":0,"2e2c":0,"2e3c":0,"2e4c":0,"2e5c":1,"2e6c":null,"2e7c":null,"2e8c":null,"4e0c":0,"4e2c":0,"4e3c":0,"4e4c":0,"4e5c":1,"4e6c":2,"4e7c":2,"4e8c":3,"6e0c":null,"6e2c":null,"6e3c":1,"6e4c":2,"6e5c":2,"6e6c":2,"6e7c":3,"6e8c":4,"8e0c":null,"8e2c":null,"8e3c":null,"8e4c":4,"8e5c":3,"8e6c":3,"8e7c":1,"8e8c":0},"30":{"0e0c":0,"0e2c":0,"0e3c":0,"0e4c":0,"0e5c":null,"0e6c":null,"0e7c":null,"0e8c":null,"2e0c":0,"2e2c":0,"2e3c":0,"2e4c":0,"2e5c":1,"2e6c":null,"2e7c":null,"2e8c":null,"4e0c":0,"4e2c":1,"4e3c":1,"4e4c":0,"4e5c":1,"4e6c":3,"4e7c":3,"4e8c":null,"6e0c":null,"6e2c":null,"6e3c":2,"6e4c":2,"6e5c":2,"6e6c":3,"6e7c":4,"6e8c":5,"8e0c":null,"8e2c":null,"8e3c":null,"8e4c":4,"8e5c":4,"8e6c":4,"8e7c":2,"8e8c":0},"40":{"0e0c":0,"0e2c":0,"0e3c":0,"0e4c":0,"0e5c":null,"0e6c":null,"0e7c":null,"0e8c":null,"2e0c":0,"2e2c":0,"2e3c":0,"2e4c":0,"2e5c":2,"2e6c":null,"2e7c":null,"2e8c":null,"4e0c":0,"4e2c":1,"4e3c":1,"4e4c":1,"4e5c":2,"4e6c":3,"4e7c":4,"4e8c":null,"6e0c":null,"6e2c":null,"6e3c":2,"6e4c":3,"6e5c":3,"6e6c":3,"6e7c":4,"6e8c":5,"8e0c":null,"8e2c":null,"8e3c":null,"8e4c":null,"8e5c":5,"8e6c":5,"8e7c":2,"8e8c":0},"50":{"0e0c":0,"0e2c":0,"0e3c":0,"0e4c":0,"0e5c":null,"0e6c":null,"0e7c":null,"0e8c":null,"2e0c":0,"2e2c":0,"2e3c":0,"2e4c":1,"2e5c":2,"2e6c":null,"2e7c":null,"2e8c":null,"4e0c":0,"4e2c":1,"4e3c":1,"4e4c":1,"4e5c":2,"4e6c":3,"4e7c":null,"4e8c":null,"6e0c":null,"6e2c":null,"6e3c":3,"6e4c":3,"6e5c":3,"6e6c":4,"6e7c":4,"6e8c":5,"8e0c":null,"8e2c":null,"8e3c":null,"8e4c":null,"8e5c":5,"8e6c":6,"8e7c":3,"8e8c":0},"60":{"0e0c":0,"0e2c":0,"0e3c":0,"0e4c":0,"0e5c":null,"0e6c":null,"0e7c":null,"0e8c":null,"2e0c":0,"2e2c":0,"2e3c":0,"2e4c":1,"2e5c":null,"2e6c":null,"2e7c":null,"2e8c":null,"4e0c":0,"4e2c":1,"4e3c":2,"4e4c":2,"4e5c":3,"4e6c":4,"4e7c":null,"4e8c":null,"6e0c":null,"6e2c":null,"6e3c":null,"6e4c":3,"6e5c":3,"6e6c":4,"6e7c":5,"6e8c":5,"8e0c":null,"8e2c":null,"8e3c":null,"8e4c":null,"8e5c":5,"8e6c":6,"8e7c":3,"8e8c":4},"70":{"0e0c":0,"0e2c":0,"0e3c":0,"0e4c":null,"0e5c":null,"0e6c":null,"0e7c":null,"0e8c":null,"2e0c":0,"2e2c":0,"2e3c":0,"2e4c":1,"2e5c":null,"2e6c":null,"2e7c":null,"2e8c":null,"4e0c":0,"4e2c":null,"4e3c":2,"4e4c":2,"4e5c":3,"4e6c":null,"4e7c":null,"4e8c":null,"6e0c":null,"6e2c":null,"6e3c":null,"6e4c":4,"6e5c":4,"6e6c":5,"6e7c":5,"6e8c":6,"8e0c":null,"8e2c":null,"8e3c":null,"8e4c":null,"8e5c":5,"8e6c":null,"8e7c":3,"8e8c":5},"80":{"0e0c":0,"0e2c":0,"0e3c":0,"0e4c":null,"0e5c":null,"0e6c":null,"0e7c":null,"0e8c":null,"2e0c":0,"2e2c":0,"2e3c":0,"2e4c":1,"2e5c":null,"2e6c":null,"2e7c":null,"2e8c":null,"4e0c":0,"4e2c":null,"4e3c":2,"4e4c":2,"4e5c":3,"4e6c":null,"4e7c":null,"4e8c":null,"6e0c":null,"6e2c":null,"6e3c":null,"6e4c":4,"6e5c":4,"6e6c":5,"6e7c":5,"6e8c":6,"8e0c":null,"8e2c":null,"8e3c":null,"8e4c":null,"8e5c":5,"8e6c":null,"8e7c":4,"8e8c":6},"90":{"0e0c":0,"0e2c":0,"0e3c":0,"0e4c":null,"0e5c":null,"0e6c":null,"0e7c":null,"0e8c":null,"2e0c":0,"2e2c":1,"2e3c":0,"2e4c":2,"2e5c":null,"2e6c":null,"2e7c":null,"2e8c":null,"4e0c":0,"4e2c":null,"4e3c":null,"4e4c":3,"4e5c":null,"4e6c":null,"4e7c":null,"4e8c":null,"6e0c":null,"6e2c":null,"6e3c":null,"6e4c":4,"6e5c":4,"6e6c":6,"6e7c":null,"6e8c":6,"8e0c":null,"8e2c":null,"8e3c":null,"8e4c":null,"8e5c":null,"8e6c":null,"8e7c":4,"8e8c":8},"100":{"0e0c":0,"0e2c":0,"0e3c":0,"0e4c":null,"0e5c":null,"0e6c":null,"0e7c":null,"0e8c":null,"2e0c":0,"2e2c":1,"2e3c":1,"2e4c":null,"2e5c":null,"2e6c":null,"2e7c":null,"2e8c":null,"4e0c":null,"4e2c":null,"4e3c":null,"4e4c":4,"4e5c":null,"4e6c":null,"4e7c":null,"4e8c":null,"6e0c":null,"6e2c":null,"6e3c":null,"6e4c":null,"6e5c":null,"6e6c":6,"6e7c":null,"6e8c":null,"8e0c":null,"8e2c":null,"8e3c":null,"8e4c":null,"8e5c":null,"8e6c":null,"8e7c":5,"8e8c":8}},"6":{"10":{"0e0c":0,"0e2c":0,"0e3c":null,"0e4c":0,"0e5c":null,"0e6c":null,"0e7c":null,"0e8c":null,"2e0c":0,"2e2c":0,"2e3c":0,"2e4c":1,"2e5c":null,"2e6c":null,"2e7c":null,"2e8c":null,"4e0c":0,"4e2c":2,"4e3c":1,"4e4c":1,"4e5c":2,"4e6c":3,"4e7c":null,"4e8c":null,"6e0c":null,"6e2c":null,"6e3c":2,"6e4c":3,"6e5c":3,"6e6c":4,"6e7c":4,"6e8c":6,"8e0c":null,"8e2c":null,"8e3c":null,"8e4c":null,"8e5c":null,"8e6c":null,"8e7c":3,"8e8c":2},"20":{"0e0c":0,"0e2c":0,"0e3c":null,"0e4c":null,"0e5c":null,"0e6c":null,"0e7c":null,"0e8c":null,"2e0c":0,"2e2c":1,"2e3c":0,"2e4c":1,"2e5c":null,"2e6c":null,"2e7c":null,"2e8c":null,"4e0c":0,"4e2c":2,"4e3c":2,"4e4c":2,"4e5c":3,"4e6c":4,"4e7c":null,"4e8c":null,"6e0c":null,"6e2c":null,"6e3c":null,"6e4c":4,"6e5c":4,"6e6c":5,"6e7c":5,"6e8c":6,"8e0c":null,"8e2c":null,"8e3c":null,"8e4c":null,"8e5c":null,"8e6c":null,"8e7c":4,"8e8c":5},"30":{"0e0c":0,"0e2c":0,"0e3c":null,"0e4c":null,"0e5c":null,"0e6c":null,"0e7c":null,"0e8c":null,"2e0c":0,"2e2c":1,"2e3c":0,"2e4c":1,"2e5c":null,"2e6c":null,"2e7c":null,"2e8c":null,"4e0c":0,"4e2c":null,"4e3c":2,"4e4c":2,"4e5c":null,"4e6c":null,"4e7c":null,"4e8c":null,"6e0c":null,"6e2c":null,"6e3c":null,"6e4c":4,"6e5c":4,"6e6c":5,"6e7c":null,"6e8c":6,"8e0c":null,"8e2c":null,"8e3c":null,"8e4c":null,"8e5c":null,"8e6c":null,"8e7c":4,"8e8c":6},"40":{"0e0c":0,"0e2c":0,"0e3c":null,"0e4c":null,"0e5c":null,"0e6c":null,"0e7c":null,"0e8c":null,"2e0c":0,"2e2c":1,"2e3c":0,"2e4c":2,"2e5c":null,"2e6c":null,"2e7c":null,"2e8c":null,"4e0c":0,"4e2c":null,"4e3c":null,"4e4c":2,"4e5c":null,"4e6c":null,"4e7c":null,"4e8c":null,"6e0c":null,"6e2c":null,"6e3c":null,"6e4c":4,"6e5c":null,"6e6c":6,"6e7c":null,"6e8c":6,"8e0c":null,"8e2c":null,"8e3c":null,"8e4c":null,"8e5c":null,"8e6c":null,"8e7c":4,"8e8c":8},"50":{"0e0c":0,"0e2c":0,"0e3c":null,"0e4c":null,"0e5c":null,"0e6c":null,"0e7c":null,"0e8c":null,"2e0c":0,"2e2c":1,"2e3c":1,"2e4c":2,"2e5c":null,"2e6c":null,"2e7c":null,"2e8c":null,"4e0c":null,"4e2c":null,"4e3c":null,"4e4c":3,"4e5c":null,"4e6c":null,"4e7c":null,"4e8c":null,"6e0c":null,"6e2c":null,"6e3c":null,"6e4c":4,"6e5c":null,"6e6c":6,"6e7c":null,"6e8c":null,"8e0c":null,"8e2c":null,"8e3c":null,"8e4c":null,"8e5c":null,"8e6c":null,"8e7c":4,"8e8c":8},"60":{"0e0c":0,"0e2c":0,"0e3c":null,"0e4c":null,"0e5c":null,"0e6c":null,"0e7c":null,"0e8c":null,"2e0c":0,"2e2c":1,"2e3c":1,"2e4c":2,"2e5c":null,"2e6c":null,"2e7c":null,"2e8c":null,"4e0c":null,"4e2c":null,"4e3c":null,"4e4c":3,"4e5c":null,"4e6c":null,"4e7c":null,"4e8c":null,"6e0c":null,"6e2c":null,"6e3c":null,"6e4c":null,"6e5c":null,"6e6c":6,"6e7c":null,"6e8c":null,"8e0c":null,"8e2c":null,"8e3c":null,"8e4c":null,"8e5c":null,"8e6c":null,"8e7c":5,"8e8c":8},"70":{"0e0c":0,"0e2c":0,"0e3c":null,"0e4c":null,"0e5c":null,"0e6c":null,"0e7c":null,"0e8c":null,"2e0c":0,"2e2c":null,"2e3c":1,"2e4c":null,"2e5c":null,"2e6c":null,"2e7c":null,"2e8c":null,"4e0c":null,"4e2c":null,"4e3c":null,"4e4c":3,"4e5c":null,"4e6c":null,"4e7c":null,"4e8c":null,"6e0c":null,"6e2c":null,"6e3c":null,"6e4c":null,"6e5c":null,"6e6c":6,"6e7c":null,"6e8c":null,"8e0c":null,"8e2c":null,"8e3c":null,"8e4c":null,"8e5c":null,"8e6c":null,"8e7c":5,"8e8c":8},"80":{"0e0c":0,"0e2c":null,"0e3c":null,"0e4c":null,"0e5c":null,"0e6c":null,"0e7c":null,"0e8c":null,"2e0c":0,"2e2c":null,"2e3c":1,"2e4c":null,"2e5c":null,"2e6c":null,"2e7c":null,"2e8c":null,"4e0c":null,"4e2c":null,"4e3c":null,"4e4c":4,"4e5c":null,"4e6c":null,"4e7c":null,"4e8c":null,"6e0c":null,"6e2c":null,"6e3c":null,"6e4c":null,"6e5c":null,"6e6c":null,"6e7c":null,"6e8c":null,"8e0c":null,"8e2c":null,"8e3c":null,"8e4c":null,"8e5c":null,"8e6c":null,"8e7c":5,"8e8c":8},"90":{"0e0c":0,"0e2c":null,"0e3c":null,"0e4c":null,"0e5c":null,"0e6c":null,"0e7c":null,"0e8c":null,"2e0c":0,"2e2c":null,"2e3c":null,"2e4c":null,"2e5c":null,"2e6c":null,"2e7c":null,"2e8c":null,"4e0c":null,"4e2c":null,"4e3c":null,"4e4c":4,"4e5c":null,"4e6c":null,"4e7c":null,"4e8c":null,"6e0c":null,"6e2c":null,"6e3c":null,"6e4c":null,"6e5c":null,"6e6c":null,"6e7c":null,"6e8c":null,"8e0c":null,"8e2c":null,"8e3c":null,"8e4c":null,"8e5c":null,"8e6c":null,"8e7c":5,"8e8c":8},"100":{"0e0c":0,"0e2c":null,"0e3c":null,"0e4c":null,"0e5c":null,"0e6c":null,"0e7c":null,"0e8c":null,"2e0c":0,"2e2c":null,"2e3c":null,"2e4c":null,"2e5c":null,"2e6c":null,"2e7c":null,"2e8c":null,"4e0c":null,"4e2c":null,"4e3c":null,"4e4c":null,"4e5c":null,"4e6c":null,"4e7c":null,"4e8c":null,"6e0c":null,"6e2c":null,"6e3c":null,"6e4c":null,"6e5c":null,"6e6c":null,"6e7c":null,"6e8c":null,"8e0c":null,"8e2c":null,"8e3c":null,"8e4c":null,"8e5c":null,"8e6c":null,"8e7c":null,"8e8c":8}}},"arm":{"7":{"10":{"0e0c":"n","0e2c":[0,["0e0c","0e1c","0e2c"]],"0e3c":[0,["0e0c","0e1c","0e2c","0e3c"]],"0e4c":[0,["0e0c","0e1c","0e2c","0e3c","0e4c"]],"0e5c":[0,["0e1c","0e2c","0e3c","0e4c"]],"0e6c":null,"0e7c":null,"0e8c":[0,["0e0c","0e8c"]],"2e0c":[0,["0e0c","1e0c"]],"2e2c":[0,["0e0c","0e1c","0e2c","1e0c","1e1c","1e2c"]],"2e3c":[0,["0e0c","0e1c","0e2c","0e3c","1e0c","1e1c","1e2c","1e3c"]],"2e4c":[0,["0e0c","0e1c","0e2c","0e3c","0e4c","1e0c","1e1c","1e2c","1e3c","1e4c"]],"2e5c":[0,["0e1c","0e2c","0e3c","1e0c","1e1c","1e2c","1e3c","1e4c"]],"2e6c":[0,["0e1c"]],"2e7c":[0,["1e2c","1e5c"]],"2e8c":[0,["1e4c"]],"4e0c":[0,["0e0c","1e0c","2e0c"]],"4e2c":[0,["0e0c","0e1c","0e2c","1e0c","1e1c","1e2c","2e0c","2e1c","2e2c"]],"4e3c":[0,["0e1c","0e2c","0e3c","1e0c","1e1c","1e2c","1e3c","2e0c","2e1c"]],"4e4c":[0,["0e0c","0e1c","0e2c","0e3c","0e4c","1e0c","1e1c","1e2c","1e3c","1e4c","2e0c","2e1c","2e2c","2e3c","2e4c"]],"4e5c":[0,["0e2c","0e4c","1e1c","1e2c","1e3c","1e4c","2e1c","2e3c"]],"4e6c":[1,["0e1c","0e2c","1e1c","1e2c","1e3c","1e5c","2e3c","2e4c","2e5c"]],"4e7c":[1,["1e1c","1e2c","2e4c"]],"4e8c":[0,["2e4c"]],"6e0c":[0,["0e0c","1e0c"]],"6e2c":[0,["0e2c","1e2c"]],"6e3c":[0,["1e2c"]],"6e4c":[0,["1e2c"]],"6e5c":[0,["1e2c"]],"6e6c":[0,["1e2c","2e1c","2e3c"]],"6e7c":[0,["1e4c"]],"6e8c":[2,["1e2c"]],"8e0c":[0,["0e0c"]],"8e2c":null,"8e3c":[1,["1e2c"]],"8e4c":[2,["1e4c","2e4c","3e3c"]],"8e5c":[2,["1e1c","1e2c","1e3c","2e3c","2e4c","3e3c"]],"8e6c":[1,["3e3c"]],"8e7c":[1,["2e3c","3e3c"]],"8e8c":[0,["2e4c"]]},"20":{"0e0c":"n","0e2c":[0,["0e0c","0e1c","0e2c"]],"0e3c":[0,["0e0c","0e1c","0e2c","0e3c"]],"0e4c":[0,["0e0c","0e1c","0e2c","0e3c","0e4c"]],"0e5c":[0,["0e1c","0e4c"]],"0e6c":null,"0e7c":null,"0e8c":[0,["0e0c","0e8c"]],"2e0c":[0,["0e0c","1e0c"]],"2e2c":[0,["0e0c","0e1c","0e2c","1e0c","1e1c","1e2c"]],"2e3c":[0,["0e0c","0e1c","0e2c","0e3c","1e0c","1e1c","1e2c","1e3c"]],"2e4c":[0,["0e0c","0e1c","0e2c","0e3c","0e4c","1e0c","1e1c","1e2c","1e3c","1e4c"]],"2e5c":[0,["1e0c","1e2c"]],"2e6c":[1,["0e0c"]],"2e7c":[1,["0e1c","1e2c"]],"2e8c":[2,["0e0c","0e2c"]],"4e0c":[0,["0e0c","1e0c","2e0c"]],"4e2c":[0,["0e0c","0e1c","0e2c","1e1c","1e2c","2e1c","2e2c"]],"4e3c":[0,["0e1c","0e3c","1e0c","1e1c","1e2c","1e3c","2e0c"]],"4e4c":[0,["0e0c","0e1c","0e2c","0e3c","1e1c","1e2c","1e3c","1e4c","2e1c","2e2c","2e3c","2e4c"]],"4e5c":[0,["0e2c","1e2c","2e3c"]],"4e6c":[1,["1e1c"]],"4e7c":[1,["1e2c"]],"4e8c":[3,["0e2c","0e3c","1e2c","1e4c"]],"6e0c":[0,["0e0c"]],"6e2c":[0,["0e2c"]],"6e3c":[0,["1e2c"]],"6e4c":[1,["1e1c","1e2c","2e3c","3e3c"]],"6e5c":[1,["0e2c","1e1c","1e2c","1e5c","2e0c","3e3c"]],"6e6c":[1,["1e1c","1e2c","1e3c","1e5c","2e1c","2e4c","2e5c"]],"6e7c":[1,["2e3c"]],"6e8c":[3,["1e2c"]],"8e0c":[0,["0e0c"]],"8e2c":null,"8e3c":[1,["1e2c"]],"8e4c":[3,["1e2c"]],"8e5c":[2,["1e2c"]],"8e6c":[2,["1e2c"]],"8e7c":[1,["2e3c","3e3c"]],"8e8c":[0,["2e4c"]]},"30":{"0e0c":"n","0e2c":[0,["0e0c","0e1c","0e2c"]],"0e3c":[0,["0e0c","0e1c","0e2c","0e3c"]],"0e4c":[0,["0e0c","0e1c","0e2c","0e3c","0e4c"]],"0e5c":[0,["0e1c","0e4c"]],"0e6c":null,"0e7c":null,"0e8c":[0,["0e0c","0e8c"]],"2e0c":[0,["0e0c","1e0c"]],"2e2c":[0,["0e0c","0e1c","0e2c","1e0c","1e1c","1e2c"]],"2e3c":[0,["0e0c","0e1c","0e2c","0e3c","1e0c","1e1c","1e2c","1e3c"]],"2e4c":[0,["0e0c","0e1c","0e2c","0e3c","1e0c","1e1c","1e2c","1e3c","1e4c"]],"2e5c":[0,["1e2c"]],"2e6c":[1,["0e0c"]],"2e7c":[1,["1e2c"]],"2e8c":[2,["0e0c","0e2c"]],"4e0c":[0,["0e0c","1e0c","2e0c"]],"4e2c":[0,["0e0c","0e2c","1e2c","2e2c"]],"4e3c":[0,["1e2c","1e3c"]],"4e4c":[0,["0e0c","0e1c","0e2c","1e2c","2e3c","2e4c"]],"4e5c":[0,["1e2c"]],"4e6c":[2,["0e0c","0e1c","1e1c","1e2c","1e3c","2e4c"]],"4e7c":[2,["0e1c","1e2c","2e6c"]],"4e8c":[3,["1e2c","1e4c"]],"6e0c":[0,["0e0c"]],"6e2c":[1,["0e0c"]],"6e3c":[1,["1e0c","1e2c","2e3c"]],"6e4c":[2,["0e0c","0e1c","1e1c","1e2c","1e3c","1e4c","2e0c","2e1c","2e3c","3e3c","3e4c"]],"6e5c":[1,["0e2c","1e1c","1e2c","1e5c"]],"6e6c":[1,["1e2c","2e5c"]],"6e7c":[2,["1e2c"]],"6e8c":[3,["1e2c"]],"8e0c":[0,["0e0c"]],"8e2c":null,"8e3c":[2,["1e0c","1e2c"]],"8e4c":[4,["0e0c","1e0c","1e1c","2e0c","2e1c","2e3c","2e4c"]],"8e5c":[3,["1e0c","1e2c","2e0c","2e5c"]],"8e6c":[3,["1e1c","1e2c","2e1c","2e3c","2e4c","2e5c"]],"8e7c":[2,["1e3c","2e1c","2e3c","2e4c","2e6c","3e3c"]],"8e8c":[0,["2e4c"]]},"40":{"0e0c":"n","0e2c":[0,["0e0c","0e1c","0e2c"]],"0e3c":[0,["0e0c","0e1c","0e2c","0e3c"]],"0e4c":[0,["0e0c","0e1c","0e2c","0e3c","0e4c"]],"0e5c":null,"0e6c":null,"0e7c":null,"0e8c":[0,["0e0c","0e8c"]],"2e0c":[0,["0e0c","1e0c"]],"2e2c":[0,["0e0c","0e1c","0e2c","1e0c","1e1c","1e2c"]],"2e3c":[0,["0e0c","0e1c","0e2c","0e3c","1e0c","1e1c","1e2c","1e3c"]],"2e4c":[0,["0e0c","0e1c","0e2c","1e1c","1e2c","1e3c","1e4c"]],"2e5c":[1,["0e0c","0e1c","1e5c"]],"2e6c":[1,["0e0c"]],"2e7c":null,"2e8c":[2,["0e0c"]],"4e0c":[0,["0e0c","1e0c","2e0c"]],"4e2c":[0,["0e0c","1e2c"]],"4e3c":[0,["1e2c","1e3c"]],"4e4c":[0,["0e0c","0e1c","1e2c","2e3c","2e4c"]],"4e5c":[1,["1e0c","1e2c"]],"4e6c":[2,["0e0c","1e2c"]],"4e7c":[2,["1e2c","2e6c"]],"4e8c":[3,["1e2c"]],"6e0c":[0,["0e0c"]],"6e2c":[1,["0e0c"]],"6e3c":[1,["1e2c","2e3c"]],"6e4c":[2,["0e0c","0e1c","1e2c","2e3c","3e3c","3e4c"]],"6e5c":[2,["0e1c","1e1c","1e2c","3e3c","3e4c"]],"6e6c":[2,["1e2c"]],"6e7c":[3,["1e1c","1e2c"]],"6e8c":[4,["0e4c","1e2c","3e5c"]],"8e0c":[0,["0e0c"]],"8e2c":null,"8e3c":[2,["1e2c"]],"8e4c":[4,["0e0c","1e0c","1e1c","2e0c","2e1c","2e3c"]],"8e5c":[3,["1e0c","1e2c","2e0c","2e5c"]],"8e6c":[3,["1e1c","1e2c"]],"8e7c":[2,["2e1c","2e6c"]],"8e8c":[0,["2e4c"]]},"50":{"0e0c":"n","0e2c":[0,["0e0c","0e1c","0e2c"]],"0e3c":[0,["0e0c","0e1c","0e2c","0e3c"]],"0e4c":[0,["0e0c","0e1c","0e3c","0e4c"]],"0e5c":null,"0e6c":null,"0e7c":null,"0e8c":[0,["0e0c","0e8c"]],"2e0c":[0,["0e0c","1e0c"]],"2e2c":[0,["0e0c","0e1c","0e2c","1e0c","1e1c","1e2c"]],"2e3c":[0,["0e0c","0e1c","0e2c","0e3c","1e0c","1e1c","1e2c","1e3c"]],"2e4c":[0,["0e0c","0e1c","1e3c"]],"2e5c":[1,["0e0c","1e5c"]],"2e6c":[1,["0e0c"]],"2e7c":null,"2e8c":[2,["0e0c"]],"4e0c":[0,["0e0c","1e0c","2e0c"]],"4e2c":[0,["0e0c","1e2c"]],"4e3c":[1,["0e0c","0e1c","1e0c","1e1c","1e2c","2e3c"]],"4e4c":[0,["0e0c","0e1c","1e2c","2e3c","2e4c"]],"4e5c":[1,["1e2c"]],"4e6c":[2,["0e0c"]],"4e7c":[2,["1e2c","2e6c"]],"4e8c":[4,["0e0c","2e8c"]],"6e0c":[0,["0e0c"]],"6e2c":[1,["0e0c"]],"6e3c":[2,["1e0c","1e2c","2e1c","2e3c"]],"6e4c":[2,["0e0c","3e4c"]],"6e5c":[2,["1e2c"]],"6e6c":[3,["0e1c","0e2c","1e1c","1e2c","1e5c","2e1c","2e4c"]],"6e7c":[3,["1e2c"]],"6e8c":[4,["1e2c"]],"8e0c":[0,["0e0c"]],"8e2c":null,"8e3c":null,"8e4c":[4,["0e0c","1e0c","1e1c","2e1c","2e3c"]],"8e5c":[3,["1e0c"]],"8e6c":[3,["1e1c"]],"8e7c":[2,["2e1c"]],"8e8c":[0,["2e4c"]]},"60":{"0e0c":"n","0e2c":[0,["0e0c","0e1c","0e2c"]],"0e3c":[0,["0e0c","0e1c","0e2c","0e3c"]],"0e4c":[0,["0e0c","0e1c","0e3c","0e4c"]],"0e5c":null,"0e6c":null,"0e7c":null,"0e8c":[0,["0e0c","0e8c"]],"2e0c":[0,["0e0c","1e0c"]],"2e2c":[0,["0e0c","0e1c","0e2c","1e1c","1e2c"]],"2e3c":[0,["0e0c","0e1c","0e2c","0e3c","1e0c","1e1c","1e2c","1e3c"]],"2e4c":[0,["0e0c","0e1c","1e3c"]],"2e5c":[1,["1e5c"]],"2e6c":null,"2e7c":null,"2e8c":null,"4e0c":[0,["0e0c","1e0c","2e0c"]],"4e2c":[0,["0e0c","1e2c"]],"4e3c":[1,["0e0c","1e0c","1e2c","2e3c"]],"4e4c":[0,["0e0c","2e4c"]],"4e5c":[2,["0e0c","1e2c"]],"4e6c":[3,["0e0c","0e1c","0e2c","1e1c","1e2c","1e3c","2e6c"]],"4e7c":[4,["0e1c"]],"4e8c":[4,["0e0c"]],"6e0c":null,"6e2c":null,"6e3c":[2,["1e0c","1e2c"]],"6e4c":[2,["0e0c"]],"6e5c":[3,["0e0c","0e1c","0e2c","1e1c","1e2c","1e3c","2e1c","2e3c","3e3c","3e4c","3e5c"]],"6e6c":[3,["1e2c"]],"6e7c":[3,["1e2c"]],"6e8c":[5,["0e2c","1e2c","3e6c"]],"8e0c":[0,["0e0c"]],"8e2c":null,"8e3c":null,"8e4c":[4,["0e0c","1e0c","2e1c"]],"8e5c":[4,["0e1c"]],"8e6c":[4,["1e1c","1e2c"]],"8e7c":[3,["1e2c","1e3c","2e1c"]],"8e8c":[0,["2e4c"]]},"70":{"0e0c":"n","0e2c":[0,["0e0c","0e1c","0e2c"]],"0e3c":[0,["0e0c","0e1c","0e2c","0e3c"]],"0e4c":[0,["0e0c","0e1c","0e3c","0e4c"]],"0e5c":null,"0e6c":null,"0e7c":null,"0e8c":[0,["0e0c","0e8c"]],"2e0c":[0,["0e0c","1e0c"]],"2e2c":[0,["0e0c","0e1c","0e2c","1e1c","1e2c"]],"2e3c":[0,["0e0c","0e1c","0e2c","0e3c","1e0c","1e1c","1e2c","1e3c"]],"2e4c":[0,["0e0c"]],"2e5c":[1,["1e5c"]],"2e6c":null,"2e7c":null,"2e8c":null,"4e0c":[0,["0e0c","1e0c","2e0c"]],"4e2c":[1,["0e0c","1e2c"]],"4e3c":[1,["0e0c","1e2c"]],"4e4c":[0,["0e0c","2e4c"]],"4e5c":[2,["0e0c","1e2c"]],"4e6c":[3,["0e0c"]],"4e7c":null,"4e8c":[4,["0e0c"]],"6e0c":null,"6e2c":null,"6e3c":[3,["0e0c","1e1c"]],"6e4c":[2,["0e0c"]],"6e5c":[3,["0e0c","0e1c","0e2c","1e2c","3e5c"]],"6e6c":[4,["0e0c","0e1c","0e2c","1e1c","1e2c","1e3c","3e5c"]],"6e7c":[4,["0e1c","1e2c","3e6c"]],"6e8c":[5,["0e2c","1e2c","3e6c"]],"8e0c":[0,["0e0c"]],"8e2c":null,"8e3c":null,"8e4c":[4,["0e0c"]],"8e5c":[4,["0e1c"]],"8e6c":[5,["2e1c"]],"8e7c":[3,["1e2c"]],"8e8c":[0,["2e4c"]]},"80":{"0e0c":"n","0e2c":[0,["0e0c","0e1c","0e2c"]],"0e3c":[0,["0e0c","0e1c","0e2c","0e3c"]],"0e4c":[0,["0e1c","0e3c"]],"0e5c":null,"0e6c":null,"0e7c":null,"0e8c":[0,["0e0c","0e8c"]],"2e0c":[0,["0e0c","1e0c"]],"2e2c":[0,["0e0c","0e1c","1e1c","1e2c"]],"2e3c":[0,["0e0c","0e1c","0e2c","0e3c","1e0c","1e1c","1e2c","1e3c"]],"2e4c":[0,["0e0c"]],"2e5c":[1,["1e5c"]],"2e6c":null,"2e7c":null,"2e8c":null,"4e0c":[0,["0e0c","1e0c"]],"4e2c":[1,["0e0c"]],"4e3c":[2,["0e0c","0e1c","1e1c","1e2c","2e3c"]],"4e4c":[0,["0e0c","2e4c"]],"4e5c":[3,["0e0c","0e1c","0e2c","1e1c","1e2c","1e3c","1e4c","2e4c","2e5c"]],"4e6c":[3,["0e0c"]],"4e7c":null,"4e8c":[4,["0e0c"]],"6e0c":null,"6e2c":null,"6e3c":[3,["0e0c"]],"6e4c":[2,["0e0c"]],"6e5c":[4,["0e0c","0e1c","1e1c","1e2c","1e3c","2e2c","2e3c","2e4c","3e4c","3e5c"]],"6e6c":[4,["0e0c","0e1c","3e5c"]],"6e7c":[4,["0e1c","1e2c","3e6c"]],"6e8c":[5,["1e2c"]],"8e0c":[0,["0e0c"]],"8e2c":null,"8e3c":null,"8e4c":null,"8e5c":[4,["0e1c"]],"8e6c":[6,["0e0c","1e1c","3e5c","3e6c"]],"8e7c":[3,["1e2c"]],"8e8c":[0,["2e4c"]]},"90":{"0e0c":"n","0e2c":[0,["0e0c","0e1c","0e2c"]],"0e3c":[0,["0e0c","0e1c","0e2c","0e3c"]],"0e4c":null,"0e5c":null,"0e6c":null,"0e7c":null,"0e8c":[0,["0e0c","0e8c"]],"2e0c":[0,["0e0c","1e0c"]],"2e2c":[0,["0e0c","0e1c","1e1c"]],"2e3c":[0,["0e0c","0e1c","0e2c","0e3c","1e0c","1e1c","1e2c","1e3c"]],"2e4c":[1,["0e0c","0e1c","1e3c"]],"2e5c":[2,["0e0c","0e3c","1e2c","1e5c"]],"2e6c":null,"2e7c":null,"2e8c":null,"4e0c":[0,["0e0c","1e0c"]],"4e2c":[2,["1e1c"]],"4e3c":[2,["0e0c","1e2c"]],"4e4c":[0,["0e0c","2e4c"]],"4e5c":[3,["0e0c","0e2c","1e2c","2e5c"]],"4e6c":null,"4e7c":null,"4e8c":[4,["0e0c"]],"6e0c":null,"6e2c":null,"6e3c":[3,["0e0c"]],"6e4c":[3,["0e0c"]],"6e5c":[4,["0e0c","0e1c","1e1c","1e2c","2e2c","2e3c","2e4c"]],"6e6c":[4,["0e0c","0e1c"]],"6e7c":[5,["0e1c","0e2c","2e3c"]],"6e8c":[6,["0e0c","0e2c","1e2c","1e4c","2e4c","2e6c","3e6c","3e8c"]],"8e0c":[0,["0e0c"]],"8e2c":null,"8e3c":null,"8e4c":null,"8e5c":[5,["0e0c","1e2c","3e3c","3e4c"]],"8e6c":[6,["0e0c","1e1c","3e5c","3e6c"]],"8e7c":[3,["1e2c"]],"8e8c":[0,["2e4c"]]},"100":{"0e0c":"n","0e2c":[0,["0e0c","0e1c","0e2c"]],"0e3c":[0,["0e0c","0e1c","0e2c","0e3c"]],"0e4c":null,"0e5c":null,"0e6c":null,"0e7c":null,"0e8c":[0,["0e0c","0e8c"]],"2e0c":[0,["0e0c","1e0c"]],"2e2c":[0,["0e0c"]],"2e3c":[0,["0e0c","0e3c","1e0c","1e2c","1e3c"]],"2e4c":[2,["0e0c","0e2c","1e2c","1e3c"]],"2e5c":[2,["0e0c","0e3c","1e2c","1e5c"]],"2e6c":null,"2e7c":null,"2e8c":null,"4e0c":[0,["0e0c","1e0c"]],"4e2c":[2,["1e1c"]],"4e3c":null,"4e4c":[0,["0e0c","2e4c"]],"4e5c":[3,["0e0c"]],"4e6c":null,"4e7c":null,"4e8c":[4,["0e0c"]],"6e0c":null,"6e2c":null,"6e3c":[3,["0e0c"]],"6e4c":[4,["0e0c","1e1c","2e2c","2e3c"]],"6e5c":[4,["0e0c"]],"6e6c":[4,["0e0c"]],"6e7c":null,"6e8c":[6,["0e0c","0e2c","1e2c","1e4c","2e4c","2e6c","3e6c","3e8c"]],"8e0c":[0,["0e0c"]],"8e2c":null,"8e3c":null,"8e4c":null,"8e5c":[5,["0e0c","1e2c","3e3c","3e4c"]],"8e6c":[6,["0e0c","1e1c","3e5c","3e6c"]],"8e7c":[3,["1e2c"]],"8e8c":[0,["2e4c"]]}},"6":{"10":{"0e0c":"n","0e2c":[0,["0e0c","0e1c","0e2c"]],"0e3c":null,"0e4c":[0,["0e0c","0e1c","0e2c","0e3c","0e4c"]],"0e5c":null,"0e6c":null,"0e7c":null,"0e8c":[0,["0e0c","0e8c"]],"2e0c":[0,["0e0c","1e0c"]],"2e2c":[0,["0e0c","0e1c","1e1c","1e2c"]],"2e3c":[0,["0e0c","0e1c","0e2c","0e3c","1e0c","1e1c","1e2c","1e3c"]],"2e4c":[0,["0e0c"]],"2e5c":[1,["1e5c"]],"2e6c":null,"2e7c":null,"2e8c":null,"4e0c":[0,["0e0c","1e0c","2e0c"]],"4e2c":[0,["1e2c"]],"4e3c":[1,["0e0c","1e0c","1e2c","2e3c"]],"4e4c":[0,["0e0c","1e2c","2e4c"]],"4e5c":[1,["1e2c"]],"4e6c":[3,["0e0c","0e1c","0e2c","1e1c","1e2c","1e3c","1e5c","2e4c","2e6c"]],"4e7c":[2,["1e2c"]],"4e8c":[4,["0e0c","1e4c","2e8c"]],"6e0c":null,"6e2c":null,"6e3c":[1,["1e2c"]],"6e4c":[2,["0e0c"]],"6e5c":[1,["0e2c"]],"6e6c":[2,["1e2c"]],"6e7c":[3,["1e2c"]],"6e8c":[5,["1e2c"]],"8e0c":[0,["0e0c"]],"8e2c":null,"8e3c":null,"8e4c":[4,["0e0c","1e0c","1e1c","2e1c"]],"8e5c":[4,["0e1c","1e1c"]],"8e6c":[3,["1e2c"]],"8e7c":[3,["1e2c"]],"8e8c":[2,["2e4c"]]},"20":{"0e0c":"n","0e2c":[0,["0e0c","0e1c","0e2c"]],"0e3c":null,"0e4c":[0,["0e0c","0e4c"]],"0e5c":null,"0e6c":null,"0e7c":null,"0e8c":[0,["0e0c","0e8c"]],"2e0c":[0,["0e0c","1e0c"]],"2e2c":[0,["0e0c"]],"2e3c":[0,["0e0c","0e1c","0e2c","0e3c","1e0c","1e1c","1e2c","1e3c"]],"2e4c":[0,["0e0c"]],"2e5c":[2,["0e0c","0e3c","1e2c","1e5c"]],"2e6c":null,"2e7c":null,"2e8c":null,"4e0c":[0,["0e0c","1e0c","2e0c"]],"4e2c":[1,["0e0c"]],"4e3c":[1,["0e0c","2e3c"]],"4e4c":[0,["0e0c","2e4c"]],"4e5c":[2,["0e0c","1e2c"]],"4e6c":[3,["0e0c","1e1c","1e2c"]],"4e7c":[3,["1e2c"]],"4e8c":[4,["0e0c","2e8c"]],"6e0c":null,"6e2c":null,"6e3c":[2,["1e0c","1e2c"]],"6e4c":[2,["0e0c"]],"6e5c":[3,["0e0c","0e2c","1e2c","3e3c"]],"6e6c":[4,["0e0c","0e1c","1e2c","3e5c"]],"6e7c":[4,["0e1c","1e2c","3e6c"]],"6e8c":[5,["1e2c"]],"8e0c":[0,["0e0c"]],"8e2c":null,"8e3c":null,"8e4c":[4,["0e0c"]],"8e5c":[5,["1e2c","3e4c"]],"8e6c":[4,["1e1c"]],"8e7c":[3,["1e2c"]],"8e8c":[2,["2e4c"]]},"30":{"0e0c":"n","0e2c":[0,["0e0c","0e1c","0e2c"]],"0e3c":null,"0e4c":null,"0e5c":null,"0e6c":null,"0e7c":null,"0e8c":[0,["0e0c","0e8c"]],"2e0c":[0,["0e0c","1e0c"]],"2e2c":[0,["0e0c"]],"2e3c":[0,["0e0c","0e1c","0e2c","0e3c","1e0c","1e1c","1e2c","1e3c"]],"2e4c":[0,["0e0c"]],"2e5c":[2,["0e0c","0e3c","1e2c","1e5c"]],"2e6c":null,"2e7c":null,"2e8c":null,"4e0c":[0,["0e0c","1e0c"]],"4e2c":[2,["0e0c","1e1c"]],"4e3c":[2,["0e0c","0e1c","1e1c","1e2c"]],"4e4c":[0,["0e0c","2e4c"]],"4e5c":[3,["0e0c","0e1c","0e2c","1e1c","1e2c"]],"4e6c":[3,["0e0c"]],"4e7c":null,"4e8c":[4,["0e0c"]],"6e0c":null,"6e2c":null,"6e3c":[3,["0e0c"]],"6e4c":[2,["0e0c"]],"6e5c":[4,["0e0c","0e1c","1e1c","1e2c","2e3c","2e4c","3e5c"]],"6e6c":[4,["0e0c"]],"6e7c":[4,["0e1c","1e2c"]],"6e8c":[6,["0e0c","0e2c","1e2c","1e4c","2e4c"]],"8e0c":[0,["0e0c"]],"8e2c":null,"8e3c":null,"8e4c":null,"8e5c":[5,["1e2c"]],"8e6c":[5,["2e1c","2e5c"]],"8e7c":[4,["1e2c"]],"8e8c":[2,["2e4c"]]},"40":{"0e0c":"n","0e2c":[0,["0e0c","0e1c","0e2c"]],"0e3c":null,"0e4c":null,"0e5c":null,"0e6c":null,"0e7c":null,"0e8c":[0,["0e0c","0e8c"]],"2e0c":[0,["0e0c","1e0c"]],"2e2c":[1,["0e0c","0e1c","1e1c","1e2c"]],"2e3c":[0,["0e0c","0e1c","0e3c","1e0c","1e2c","1e3c"]],"2e4c":[0,["0e0c"]],"2e5c":[2,["0e0c","0e3c","1e2c","1e5c"]],"2e6c":null,"2e7c":null,"2e8c":null,"4e0c":[0,["0e0c","1e0c"]],"4e2c":[2,["1e1c"]],"4e3c":[2,["0e0c","1e2c"]],"4e4c":[0,["0e0c","2e4c"]],"4e5c":[3,["0e0c"]],"4e6c":[4,["0e1c"]],"4e7c":null,"4e8c":[4,["0e0c"]],"6e0c":null,"6e2c":null,"6e3c":[3,["0e0c"]],"6e4c":[2,["0e0c"]],"6e5c":[4,["0e0c","0e1c","1e1c","1e2c","2e4c"]],"6e6c":[5,["0e0c","0e1c","1e1c","1e3c","3e5c","3e6c"]],"6e7c":null,"6e8c":[6,["0e0c","0e2c","1e2c","1e4c","2e4c"]],"8e0c":[0,["0e0c"]],"8e2c":null,"8e3c":null,"8e4c":null,"8e5c":[5,["1e2c"]],"8e6c":null,"8e7c":[4,["1e2c"]],"8e8c":[5,["1e3c","3e4c","3e5c","3e6c"]]},"50":{"0e0c":"n","0e2c":[0,["0e0c","0e1c","0e2c"]],"0e3c":null,"0e4c":null,"0e5c":null,"0e6c":null,"0e7c":null,"0e8c":[0,["0e0c","0e8c"]],"2e0c":[0,["0e0c","1e0c"]],"2e2c":[1,["0e0c","0e1c","1e1c"]],"2e3c":[0,["0e0c","0e3c","1e2c","1e3c"]],"2e4c":[0,["0e0c"]],"2e5c":[2,["0e0c","0e3c","1e2c","1e5c"]],"2e6c":null,"2e7c":null,"2e8c":null,"4e0c":[0,["0e0c","1e0c"]],"4e2c":[2,["1e1c"]],"4e3c":[2,["0e0c"]],"4e4c":[0,["0e0c","2e4c"]],"4e5c":null,"4e6c":null,"4e7c":null,"4e8c":[4,["0e0c"]],"6e0c":null,"6e2c":null,"6e3c":[3,["0e0c"]],"6e4c":[2,["0e0c"]],"6e5c":[4,["0e0c"]],"6e6c":[5,["0e0c","0e1c","1e1c","3e5c"]],"6e7c":null,"6e8c":[6,["0e0c","0e2c","1e2c","1e4c","2e4c"]],"8e0c":[0,["0e0c"]],"8e2c":null,"8e3c":null,"8e4c":null,"8e5c":[5,["1e2c"]],"8e6c":null,"8e7c":[4,["1e2c"]],"8e8c":[5,["1e3c","3e4c","3e6c"]]},"60":{"0e0c":"n","0e2c":[0,["0e1c"]],"0e3c":null,"0e4c":null,"0e5c":null,"0e6c":null,"0e7c":null,"0e8c":[0,["0e0c","0e8c"]],"2e0c":[0,["0e0c","1e0c"]],"2e2c":[1,["0e0c","0e1c"]],"2e3c":[0,["0e0c","1e2c","1e3c"]],"2e4c":[1,["0e0c"]],"2e5c":null,"2e6c":null,"2e7c":null,"2e8c":null,"4e0c":[0,["0e0c"]],"4e2c":null,"4e3c":[2,["0e0c"]],"4e4c":[0,["0e0c","2e4c"]],"4e5c":null,"4e6c":null,"4e7c":null,"4e8c":[4,["0e0c"]],"6e0c":null,"6e2c":null,"6e3c":null,"6e4c":[3,["0e0c"]],"6e5c":[4,["0e0c"]],"6e6c":[5,["0e0c","0e1c","1e1c"]],"6e7c":null,"6e8c":[6,["0e0c","1e4c"]],"8e0c":[0,["0e0c"]],"8e2c":null,"8e3c":null,"8e4c":null,"8e5c":[5,["1e2c"]],"8e6c":null,"8e7c":[4,["1e2c"]],"8e8c":[5,["3e6c"]]},"70":{"0e0c":"n","0e2c":[0,["0e1c"]],"0e3c":null,"0e4c":null,"0e5c":null,"0e6c":null,"0e7c":null,"0e8c":[0,["0e0c","0e8c"]],"2e0c":[0,["0e0c","1e0c"]],"2e2c":[1,["0e0c","0e1c"]],"2e3c":[0,["0e0c","1e3c"]],"2e4c":[2,["0e0c"]],"2e5c":null,"2e6c":null,"2e7c":null,"2e8c":null,"4e0c":null,"4e2c":null,"4e3c":null,"4e4c":[0,["2e4c"]],"4e5c":null,"4e6c":null,"4e7c":null,"4e8c":null,"6e0c":null,"6e2c":null,"6e3c":null,"6e4c":[4,["0e0c","2e3c"]],"6e5c":[4,["0e0c"]],"6e6c":[5,["0e1c"]],"6e7c":null,"6e8c":[6,["0e0c","1e4c"]],"8e0c":[0,["0e0c"]],"8e2c":null,"8e3c":null,"8e4c":null,"8e5c":[5,["1e2c"]],"8e6c":null,"8e7c":[5,["1e1c","1e2c","1e4c","3e3c","3e4c"]],"8e8c":[6,["1e4c","3e4c"]]},"80":{"0e0c":"n","0e2c":[0,["0e1c"]],"0e3c":null,"0e4c":null,"0e5c":null,"0e6c":null,"0e7c":null,"0e8c":[0,["0e0c","0e8c"]],"2e0c":[0,["0e0c","1e0c"]],"2e2c":null,"2e3c":[0,["0e0c","1e3c"]],"2e4c":null,"2e5c":null,"2e6c":null,"2e7c":null,"2e8c":null,"4e0c":null,"4e2c":null,"4e3c":null,"4e4c":[0,["2e4c"]],"4e5c":null,"4e6c":null,"4e7c":null,"4e8c":null,"6e0c":null,"6e2c":null,"6e3c":null,"6e4c":null,"6e5c":null,"6e6c":[6,["2e4c","3e6c"]],"6e7c":null,"6e8c":[6,["0e0c","1e4c"]],"8e0c":[0,["0e0c"]],"8e2c":null,"8e3c":null,"8e4c":null,"8e5c":[5,["1e2c"]],"8e6c":null,"8e7c":[5,["1e2c","3e3c","3e4c"]],"8e8c":[8,["0e0c","2e4c","4e8c"]]},"90":{"0e0c":"n","0e2c":[0,["0e1c"]],"0e3c":null,"0e4c":null,"0e5c":null,"0e6c":null,"0e7c":null,"0e8c":[0,["0e0c","0e8c"]],"2e0c":[0,["0e0c","1e0c"]],"2e2c":null,"2e3c":[0,["0e0c","1e3c"]],"2e4c":null,"2e5c":null,"2e6c":null,"2e7c":null,"2e8c":null,"4e0c":null,"4e2c":null,"4e3c":null,"4e4c":[3,["1e3c"]],"4e5c":null,"4e6c":null,"4e7c":null,"4e8c":null,"6e0c":null,"6e2c":null,"6e3c":null,"6e4c":null,"6e5c":null,"6e6c":[6,["2e4c","3e6c"]],"6e7c":null,"6e8c":[6,["0e0c","1e4c"]],"8e0c":[0,["0e0c"]],"8e2c":null,"8e3c":null,"8e4c":null,"8e5c":[5,["1e2c"]],"8e6c":null,"8e7c":[5,["1e2c"]],"8e8c":[8,["0e0c","2e4c","4e8c"]]},"100":{"0e0c":"n","0e2c":[0,["0e1c"]],"0e3c":null,"0e4c":null,"0e5c":null,"0e6c":null,"0e7c":null,"0e8c":[0,["0e0c","0e8c"]],"2e0c":[0,["0e0c","1e0c"]],"2e2c":null,"2e3c":[0,["0e0c","1e3c"]],"2e4c":null,"2e5c":null,"2e6c":null,"2e7c":null,"2e8c":null,"4e0c":null,"4e2c":null,"4e3c":null,"4e4c":[4,["0e0c","1e2c"]],"4e5c":null,"4e6c":null,"4e7c":null,"4e8c":null,"6e0c":null,"6e2c":null,"6e3c":null,"6e4c":null,"6e5c":null,"6e6c":[6,["2e4c","3e6c"]],"6e7c":null,"6e8c":[6,["0e0c","1e4c"]],"8e0c":[0,["0e0c"]],"8e2c":null,"8e3c":null,"8e4c":null,"8e5c":[5,["1e2c"]],"8e6c":null,"8e7c":[6,["0e1c","1e1c","1e2c","1e3c","2e2c","2e3c","2e5c","3e4c","3e6c"]],"8e8c":[8,["0e0c","2e4c","4e8c"]]}}}};

// probFilter = {mode: "pair"|"arm", moves: "6"|"7", threshold: "10".."100"}
// normal/inverse のどちらかが条件を満たせば通す。満たした側を rzp.probFilterSides に記録する。
//   ペア数    : ペア数 >= 最小ペア数
//   ペア数+ARM: ペア数 >= 最小ペア数 かつ ARM が一覧に含まれる
// 5手で完成する確率(実測値)。DRM, ARM, ペア数 → %。
const PAIR_ARM_RAW_DATA = {
    5: [
    [4,4,0,0,0,44.4],[4,4,0,1,0,0.0],[4,4,0,2,0,0.0],[4,4,0,3,0,0.0],[4,4,0,4,0,0.0],[4,4,1,0,0,0.0],[4,4,1,1,0,0.0],[4,4,1,2,0,1.0],
    [4,4,1,3,0,0.0],[4,4,1,4,0,0.0],[4,4,2,0,0,0.0],[4,4,2,1,0,0.0],[4,4,2,2,0,0.0],[4,4,2,3,0,0.0],[4,4,2,4,0,27.8],[4,4,0,0,1,0.0],
    [4,4,0,1,1,1.1],[4,4,0,2,1,1.1],[4,4,0,3,1,0.0],[4,4,1,0,1,0.0],[4,4,1,1,1,0.0],[4,4,1,2,1,5.8],[4,4,1,3,1,0.2],[4,4,1,4,1,0.0],
    [4,4,2,1,1,0.0],[4,4,2,2,1,0.0],[4,4,2,3,1,1.1],[4,4,2,4,1,0.0],[4,4,0,0,2,17.9],[4,4,0,1,2,7.2],[4,4,0,2,2,4.7],[4,4,1,0,2,2.8],
    [4,4,1,1,2,9.1],[4,4,1,2,2,23.2],[4,4,1,3,2,8.3],[4,4,1,4,2,2.8],[4,4,2,2,2,2.8],[4,4,2,3,2,6.7],[4,4,2,4,2,14.2],[4,4,0,0,3,16.7],
    [4,4,0,1,3,38.9],[4,4,1,1,3,36.1],[4,4,1,2,3,38.1],[4,4,1,3,3,41.7],[4,4,2,3,3,41.7],[4,4,2,4,3,0.0],[4,4,0,0,4,88.9],[4,4,1,2,4,66.7],
    [4,4,2,4,4,83.3],[2,3,0,0,0,25.0],[2,3,0,1,0,4.2],[2,3,0,2,0,2.8],[2,3,0,3,0,12.5],[2,3,1,0,0,6.2],[2,3,1,1,0,2.8],[2,3,1,2,0,20.8],
    [2,3,1,3,0,25.0],[2,3,0,0,1,91.7],[2,3,0,1,1,16.7],[2,3,0,2,1,37.5],[2,3,1,1,1,37.5],[2,3,1,2,1,41.7],[2,3,1,3,1,66.7],[8,7,0,6,1,0.0],
    [8,7,1,4,1,0.0],[8,7,1,5,1,0.0],[8,7,1,6,1,0.0],[8,7,2,2,1,0.0],[8,7,2,3,1,0.0],[8,7,2,4,1,0.0],[8,7,2,5,1,0.0],[8,7,3,1,1,0.0],
    [8,7,3,2,1,0.0],[8,7,3,3,1,0.0],[8,7,4,1,1,0.0],[8,7,0,5,2,0.0],[8,7,1,3,2,0.0],[8,7,1,4,2,0.0],[8,7,1,5,2,0.0],[8,7,1,6,2,0.0],
    [8,7,2,1,2,0.0],[8,7,2,2,2,0.0],[8,7,2,3,2,0.0],[8,7,2,4,2,0.0],[8,7,2,5,2,0.0],[8,7,2,6,2,0.0],[8,7,3,1,2,0.0],[8,7,3,2,2,0.0],
    [8,7,3,3,2,0.0],[8,7,3,4,2,0.0],[8,7,4,2,2,0.0],[8,7,0,4,3,0.0],[8,7,1,2,3,0.0],[8,7,1,3,3,0.0],[8,7,1,4,3,0.0],[8,7,1,5,3,0.0],
    [8,7,1,6,3,0.0],[8,7,2,1,3,0.0],[8,7,2,2,3,0.0],[8,7,2,3,3,0.0],[8,7,2,4,3,0.0],[8,7,2,5,3,0.0],[8,7,2,6,3,0.0],[8,7,3,1,3,0.0],
    [8,7,3,2,3,0.0],[8,7,3,3,3,0.0],[8,7,3,4,3,0.0],[8,7,3,5,3,0.0],[8,7,4,3,3,0.0],[8,7,0,3,4,0.0],[8,7,1,1,4,0.0],[8,7,1,2,4,11.9],
    [8,7,1,3,4,0.0],[8,7,1,4,4,0.0],[8,7,1,5,4,0.0],[8,7,2,1,4,0.0],[8,7,2,2,4,0.0],[8,7,2,3,4,0.0],[8,7,2,4,4,0.0],[8,7,2,5,4,0.0],
    [8,7,2,6,4,0.0],[8,7,3,2,4,0.0],[8,7,3,3,4,0.0],[8,7,3,4,4,0.0],[8,7,3,5,4,0.0],[8,7,3,6,4,0.0],[8,7,4,4,4,0.0],[8,7,0,2,5,0.0],
    [8,7,1,1,5,16.7],[8,7,1,2,5,56.7],[8,7,1,3,5,22.9],[8,7,1,4,5,30.8],[8,7,2,1,5,22.2],[8,7,2,2,5,0.0],[8,7,2,3,5,7.6],[8,7,2,4,5,6.1],
    [8,7,2,5,5,0.0],[8,7,2,6,5,22.2],[8,7,3,3,5,30.8],[8,7,3,4,5,22.9],[8,7,3,5,5,0.0],[8,7,3,6,5,8.3],[8,7,4,5,5,0.0],[8,7,0,1,6,66.7],
    [8,7,1,1,6,50.0],[8,7,1,2,6,100.0],[8,7,1,3,6,75.0],[8,7,2,2,6,0.0],[8,7,2,3,6,37.5],[8,7,2,4,6,25.0],[8,7,2,5,6,0.0],[8,7,3,4,6,75.0],
    [8,7,3,5,6,50.0],[8,7,3,6,6,50.0],[8,7,4,6,6,0.0],[2,4,0,0,0,5.6],[2,4,0,1,0,0.0],[2,4,0,2,0,0.0],[2,4,0,3,0,0.0],[2,4,0,4,0,0.0],
    [2,4,1,0,0,0.0],[2,4,1,1,0,0.0],[2,4,1,2,0,0.0],[2,4,1,3,0,0.0],[2,4,1,4,0,0.0],[2,4,0,0,1,22.2],[2,4,0,1,1,8.3],[2,4,0,2,1,1.7],
    [2,4,0,3,1,0.0],[2,4,1,1,1,4.2],[2,4,1,2,1,5.0],[2,4,1,3,1,4.2],[2,4,1,4,1,0.0],[2,4,0,0,2,38.9],[2,4,0,1,2,25.0],[2,4,0,2,2,11.1],
    [2,4,1,2,2,11.1],[2,4,1,3,2,25.0],[2,4,1,4,2,22.2],[4,5,0,2,0,0.0],[4,5,0,3,0,0.0],[4,5,0,4,0,0.0],[4,5,0,5,0,0.0],[4,5,1,1,0,0.0],
    [4,5,1,2,0,0.0],[4,5,1,3,0,0.0],[4,5,1,4,0,0.0],[4,5,2,0,0,0.0],[4,5,2,1,0,0.0],[4,5,2,2,0,0.0],[4,5,2,3,0,0.0],[4,5,0,1,1,0.0],
    [4,5,0,2,1,0.6],[4,5,0,3,1,0.0],[4,5,0,4,1,0.0],[4,5,1,0,1,0.0],[4,5,1,1,1,0.2],[4,5,1,2,1,1.9],[4,5,1,3,1,0.0],[4,5,1,4,1,0.2],
    [4,5,1,5,1,0.0],[4,5,2,1,1,0.0],[4,5,2,2,1,0.0],[4,5,2,3,1,0.6],[4,5,2,4,1,0.0],[4,5,0,0,2,0.0],[4,5,0,1,2,0.0],[4,5,0,2,2,1.2],
    [4,5,0,3,2,0.0],[4,5,1,0,2,0.0],[4,5,1,1,2,0.6],[4,5,1,2,2,3.5],[4,5,1,3,2,0.6],[4,5,1,4,2,0.6],[4,5,1,5,2,0.0],[4,5,2,2,2,0.0],
    [4,5,2,3,2,1.2],[4,5,2,4,2,0.0],[4,5,2,5,2,0.0],[4,5,0,0,3,11.1],[4,5,0,1,3,5.6],[4,5,0,2,3,0.0],[4,5,1,1,3,9.3],[4,5,1,2,3,8.7],
    [4,5,1,3,3,2.4],[4,5,1,4,3,5.6],[4,5,2,3,3,0.0],[4,5,2,4,3,1.9],[4,5,2,5,3,0.0],[6,5,0,3,0,0.0],[6,5,0,4,0,0.0],[6,5,0,5,0,0.0],
    [6,5,1,2,0,0.0],[6,5,1,3,0,0.0],[6,5,1,4,0,0.0],[6,5,2,1,0,0.0],[6,5,2,2,0,0.0],[6,5,2,3,0,0.0],[6,5,3,0,0,0.0],[6,5,3,1,0,0.0],
    [6,5,3,2,0,0.0],[6,5,0,2,1,0.0],[6,5,0,3,1,0.0],[6,5,0,4,1,0.0],[6,5,1,1,1,0.0],[6,5,1,2,1,0.2],[6,5,1,3,1,0.0],[6,5,1,4,1,0.0],
    [6,5,1,5,1,0.0],[6,5,2,0,1,0.0],[6,5,2,1,1,0.0],[6,5,2,2,1,0.0],[6,5,2,3,1,0.0],[6,5,2,4,1,0.0],[6,5,3,1,1,0.0],[6,5,3,2,1,0.0],
    [6,5,3,3,1,0.0],[6,5,0,1,2,0.0],[6,5,0,2,2,1.0],[6,5,0,3,2,0.0],[6,5,1,0,2,0.0],[6,5,1,1,2,0.4],[6,5,1,2,2,2.0],[6,5,1,3,2,0.1],
    [6,5,1,4,2,0.0],[6,5,1,5,2,0.0],[6,5,2,0,2,0.0],[6,5,2,1,2,0.0],[6,5,2,2,2,0.0],[6,5,2,3,2,0.0],[6,5,2,4,2,0.4],[6,5,2,5,2,0.0],
    [6,5,3,2,2,0.0],[6,5,3,3,2,1.0],[6,5,3,4,2,0.0],[6,5,0,0,3,0.0],[6,5,0,1,3,0.0],[6,5,0,2,3,0.0],[6,5,1,0,3,0.0],[6,5,1,1,3,1.7],
    [6,5,1,2,3,3.2],[6,5,1,3,3,0.6],[6,5,1,4,3,0.0],[6,5,2,1,3,0.0],[6,5,2,2,3,4.3],[6,5,2,3,3,0.6],[6,5,2,4,3,0.6],[6,5,2,5,3,0.0],
    [6,5,3,3,3,3.2],[6,5,3,4,3,0.8],[6,5,3,5,3,0.0],[6,5,0,0,4,16.7],[6,5,0,1,4,5.6],[6,5,1,1,4,11.1],[6,5,1,2,4,14.3],[6,5,1,3,4,0.0],
    [6,5,2,2,4,0.0],[6,5,2,3,4,1.2],[6,5,2,4,4,8.3],[6,5,3,4,4,2.8],[6,5,3,5,4,0.0],[6,4,0,2,0,0.0],[6,4,0,3,0,0.0],[6,4,0,4,0,0.0],
    [6,4,1,0,0,0.0],[6,4,1,1,0,0.0],[6,4,1,2,0,0.0],[6,4,1,3,0,0.0],[6,4,1,4,0,0.0],[6,4,2,0,0,0.0],[6,4,2,1,0,0.0],[6,4,2,2,0,0.0],
    [6,4,2,3,0,0.0],[6,4,2,4,0,0.0],[6,4,3,0,0,0.0],[6,4,3,1,0,0.0],[6,4,3,2,0,0.0],[6,4,0,1,1,0.0],[6,4,0,2,1,0.0],[6,4,0,3,1,0.0],
    [6,4,1,0,1,0.0],[6,4,1,1,1,0.0],[6,4,1,2,1,0.0],[6,4,1,3,1,0.0],[6,4,1,4,1,0.0],[6,4,2,0,1,0.0],[6,4,2,1,1,0.0],[6,4,2,2,1,0.0],
    [6,4,2,3,1,0.0],[6,4,2,4,1,0.0],[6,4,3,1,1,0.0],[6,4,3,2,1,0.0],[6,4,3,3,1,0.0],[6,4,0,0,2,5.6],[6,4,0,1,2,0.0],[6,4,0,2,2,0.0],
    [6,4,1,0,2,0.0],[6,4,1,1,2,0.8],[6,4,1,2,2,0.9],[6,4,1,3,2,0.0],[6,4,1,4,2,0.0],[6,4,2,0,2,0.0],[6,4,2,1,2,0.0],[6,4,2,2,2,0.0],
    [6,4,2,3,2,0.8],[6,4,2,4,2,0.0],[6,4,3,2,2,0.0],[6,4,3,3,2,0.0],[6,4,3,4,2,0.0],[6,4,0,0,3,22.2],[6,4,0,1,3,0.0],[6,4,1,0,3,0.0],
    [6,4,1,1,3,2.1],[6,4,1,2,3,3.0],[6,4,1,3,3,0.0],[6,4,2,1,3,0.0],[6,4,2,2,3,0.9],[6,4,2,3,3,3.1],[6,4,2,4,3,0.0],[6,4,3,3,3,0.0],
    [6,4,3,4,3,0.0],[6,4,0,0,4,38.9],[6,4,1,0,4,0.0],[6,4,1,1,4,25.0],[6,4,1,2,4,7.7],[6,4,2,2,4,7.7],[6,4,2,3,4,25.0],[6,4,2,4,4,0.0],
    [6,4,3,4,4,33.3],[6,6,0,4,0,0.0],[6,6,0,5,0,0.0],[6,6,0,6,0,0.0],[6,6,1,2,0,0.0],[6,6,1,3,0,0.0],[6,6,1,4,0,0.0],[6,6,1,5,0,0.0],
    [6,6,1,6,0,0.0],[6,6,2,0,0,0.0],[6,6,2,1,0,0.0],[6,6,2,2,0,0.0],[6,6,2,3,0,0.0],[6,6,2,4,0,0.0],[6,6,3,0,0,0.0],[6,6,3,1,0,0.0],
    [6,6,3,2,0,0.0],[6,6,0,3,1,0.0],[6,6,0,4,1,0.0],[6,6,0,5,1,0.0],[6,6,1,1,1,0.0],[6,6,1,2,1,2.1],[6,6,1,3,1,0.0],[6,6,1,4,1,0.0],
    [6,6,1,5,1,0.0],[6,6,1,6,1,0.0],[6,6,2,0,1,0.0],[6,6,2,1,1,0.0],[6,6,2,2,1,0.0],[6,6,2,3,1,0.0],[6,6,2,4,1,0.4],[6,6,2,5,1,0.0],
    [6,6,3,1,1,0.0],[6,6,3,2,1,0.0],[6,6,3,3,1,0.0],[6,6,0,2,2,0.0],[6,6,0,3,2,0.0],[6,6,0,4,2,0.0],[6,6,1,0,2,0.0],[6,6,1,1,2,0.0],
    [6,6,1,2,2,1.4],[6,6,1,3,2,0.0],[6,6,1,4,2,0.0],[6,6,1,5,2,0.0],[6,6,1,6,2,0.0],[6,6,2,0,2,0.0],[6,6,2,1,2,0.0],[6,6,2,2,2,0.0],
    [6,6,2,3,2,0.2],[6,6,2,4,2,0.3],[6,6,2,5,2,0.0],[6,6,2,6,2,0.0],[6,6,3,2,2,0.0],[6,6,3,3,2,0.0],[6,6,3,4,2,0.0],[6,6,0,1,3,0.0],
    [6,6,0,2,3,0.0],[6,6,0,3,3,0.0],[6,6,1,0,3,0.0],[6,6,1,1,3,1.7],[6,6,1,2,3,3.6],[6,6,1,3,3,1.7],[6,6,1,4,3,0.0],[6,6,1,5,3,1.9],
    [6,6,2,1,3,1.9],[6,6,2,2,3,0.0],[6,6,2,3,3,0.9],[6,6,2,4,3,0.8],[6,6,2,5,3,0.8],[6,6,2,6,3,0.0],[6,6,3,3,3,0.0],[6,6,3,4,3,0.0],
    [6,6,3,5,3,0.0],[6,6,0,0,4,0.0],[6,6,0,1,4,0.0],[6,6,0,2,4,0.0],[6,6,1,0,4,0.0],[6,6,1,1,4,0.0],[6,6,1,2,4,2.7],[6,6,1,3,4,0.6],
    [6,6,1,4,4,0.0],[6,6,2,2,4,0.0],[6,6,2,3,4,0.0],[6,6,2,4,4,1.8],[6,6,2,5,4,0.0],[6,6,2,6,4,0.0],[6,6,3,4,4,0.0],[6,6,3,5,4,0.0],
    [6,6,3,6,4,0.0],[6,6,0,0,5,16.7],[6,6,0,1,5,16.7],[6,6,1,1,5,16.7],[6,6,1,2,5,2.3],[6,6,1,3,5,0.0],[6,6,2,3,5,0.0],[6,6,2,4,5,9.1],
    [6,6,2,5,5,0.0],[6,6,3,5,5,16.7],[6,6,3,6,5,8.3],[6,6,0,0,6,0.0],[6,6,1,2,6,0.0],[6,6,2,4,6,0.0],[6,6,3,6,6,50.0],[4,3,0,1,0,0.0],
    [4,3,0,2,0,0.0],[4,3,0,3,0,0.0],[4,3,1,0,0,0.0],[4,3,1,1,0,0.0],[4,3,1,2,0,0.5],[4,3,1,3,0,0.0],[4,3,2,0,0,0.0],[4,3,2,1,0,0.0],
    [4,3,2,2,0,0.0],[4,3,0,0,1,0.0],[4,3,0,1,1,1.4],[4,3,0,2,1,0.0],[4,3,1,0,1,0.0],[4,3,1,1,1,0.7],[4,3,1,2,1,2.4],[4,3,1,3,1,0.0],
    [4,3,2,1,1,0.0],[4,3,2,2,1,0.0],[4,3,2,3,1,0.0],[4,3,0,0,2,11.1],[4,3,0,1,2,0.0],[4,3,1,1,2,2.8],[4,3,1,2,2,9.7],[4,3,2,2,2,0.0],
    [4,3,2,3,2,0.0],[2,2,0,0,0,0.0],[2,2,0,1,0,0.0],[2,2,0,2,0,0.0],[2,2,1,0,0,0.0],[2,2,1,1,0,0.0],[2,2,1,2,0,0.0],[2,2,0,0,1,16.7],
    [2,2,0,1,1,16.7],[2,2,1,1,1,16.7],[2,2,1,2,1,0.0],[2,2,0,0,2,0.0],[2,2,1,2,2,0.0],[4,2,0,0,0,0.0],[4,2,0,1,0,0.0],[4,2,0,2,0,0.0],
    [4,2,1,0,0,0.0],[4,2,1,1,0,0.0],[4,2,1,2,0,0.0],[4,2,2,0,0,0.0],[4,2,2,1,0,0.0],[4,2,2,2,0,0.0],[4,2,0,0,1,5.6],[4,2,0,1,1,0.0],
    [4,2,1,0,1,0.0],[4,2,1,1,1,0.0],[4,2,1,2,1,0.0],[4,2,2,1,1,0.0],[4,2,2,2,1,0.0],[4,2,0,0,2,11.1],[4,2,1,0,2,0.0],[4,2,1,1,2,11.1],
    [4,2,1,2,2,0.0],[4,2,2,2,2,0.0],[4,6,0,2,0,0.0],[4,6,0,3,0,0.0],[4,6,0,4,0,0.0],[4,6,0,5,0,0.0],[4,6,0,6,0,0.0],[4,6,1,0,0,0.0],
    [4,6,1,1,0,0.0],[4,6,1,2,0,0.0],[4,6,1,3,0,0.0],[4,6,1,4,0,0.0],[4,6,1,5,0,0.0],[4,6,1,6,0,0.0],[4,6,2,0,0,0.0],[4,6,2,1,0,0.0],
    [4,6,2,2,0,0.0],[4,6,2,3,0,0.0],[4,6,2,4,0,0.0],[4,6,0,1,1,0.0],[4,6,0,2,1,0.0],[4,6,0,3,1,0.0],[4,6,0,4,1,0.0],[4,6,0,5,1,0.0],
    [4,6,1,0,1,0.0],[4,6,1,1,1,0.0],[4,6,1,2,1,0.0],[4,6,1,3,1,0.0],[4,6,1,4,1,0.0],[4,6,1,5,1,0.0],[4,6,1,6,1,0.0],[4,6,2,1,1,0.0],
    [4,6,2,2,1,0.0],[4,6,2,3,1,0.3],[4,6,2,4,1,0.7],[4,6,2,5,1,0.0],[4,6,0,0,2,0.0],[4,6,0,1,2,0.0],[4,6,0,2,2,0.0],[4,6,0,3,2,0.0],
    [4,6,0,4,2,0.0],[4,6,1,0,2,0.0],[4,6,1,1,2,0.0],[4,6,1,2,2,0.3],[4,6,1,3,2,0.4],[4,6,1,4,2,0.0],[4,6,1,5,2,0.0],[4,6,1,6,2,0.0],
    [4,6,2,2,2,0.0],[4,6,2,3,2,0.0],[4,6,2,4,2,0.5],[4,6,2,5,2,0.0],[4,6,2,6,2,0.0],[4,6,0,0,3,5.6],[4,6,0,1,3,0.0],[4,6,0,2,3,1.4],
    [4,6,0,3,3,0.0],[4,6,1,1,3,3.7],[4,6,1,2,3,3.5],[4,6,1,3,3,0.4],[4,6,1,4,3,0.0],[4,6,1,5,3,3.7],[4,6,2,3,3,0.0],[4,6,2,4,3,3.5],
    [4,6,2,5,3,0.0],[4,6,2,6,3,0.0],[4,6,0,0,4,11.1],[4,6,0,1,4,11.1],[4,6,0,2,4,0.0],[4,6,1,2,4,4.2],[4,6,1,3,4,4.2],[4,6,1,4,4,0.0],
    [4,6,2,4,4,0.0],[4,6,2,5,4,0.0],[4,6,2,6,4,0.0],[4,7,0,4,0,0.0],[4,7,0,5,0,0.0],[4,7,0,6,0,0.0],[4,7,1,2,0,0.0],[4,7,1,3,0,0.0],
    [4,7,1,4,0,0.0],[4,7,1,5,0,0.0],[4,7,2,1,0,0.0],[4,7,2,2,0,0.0],[4,7,2,3,0,0.0],[4,7,0,2,1,0.0],[4,7,0,3,1,0.0],[4,7,0,4,1,0.0],
    [4,7,0,5,1,0.0],[4,7,0,6,1,0.0],[4,7,1,1,1,0.0],[4,7,1,2,1,0.0],[4,7,1,3,1,0.0],[4,7,1,4,1,0.0],[4,7,1,5,1,0.0],[4,7,1,6,1,0.0],
    [4,7,2,1,1,0.0],[4,7,2,2,1,0.0],[4,7,2,3,1,0.0],[4,7,2,4,1,0.0],[4,7,2,5,1,0.0],[4,7,0,1,2,0.0],[4,7,0,2,2,0.0],[4,7,0,3,2,0.0],
    [4,7,0,4,2,0.0],[4,7,0,5,2,0.0],[4,7,1,1,2,0.0],[4,7,1,2,2,1.2],[4,7,1,3,2,0.0],[4,7,1,4,2,0.0],[4,7,1,5,2,0.0],[4,7,1,6,2,0.0],
    [4,7,2,2,2,0.0],[4,7,2,3,2,0.0],[4,7,2,4,2,0.0],[4,7,2,5,2,0.0],[4,7,2,6,2,0.0],[4,7,0,1,3,2.8],[4,7,0,2,3,0.0],[4,7,0,3,3,1.9],
    [4,7,0,4,3,0.0],[4,7,1,1,3,0.0],[4,7,1,2,3,8.3],[4,7,1,3,3,0.0],[4,7,1,4,3,0.0],[4,7,1,5,3,0.0],[4,7,1,6,3,0.0],[4,7,2,3,3,0.0],
    [4,7,2,4,3,1.9],[4,7,2,5,3,0.0],[4,7,2,6,3,2.8],[4,7,0,1,4,0.0],[4,7,0,2,4,0.0],[4,7,1,3,4,0.0],[4,7,1,4,4,0.0],[4,7,2,5,4,0.0],
    [4,7,2,6,4,0.0],[4,8,0,4,0,0.0],[4,8,0,6,0,0.0],[4,8,0,8,0,0.0],[4,8,1,2,0,0.0],[4,8,1,4,0,0.0],[4,8,1,6,0,0.0],[4,8,2,0,0,0.0],
    [4,8,2,2,0,0.0],[4,8,2,4,0,0.0],[4,8,0,4,1,0.0],[4,8,0,5,1,0.0],[4,8,0,6,1,0.0],[4,8,1,2,1,0.0],[4,8,1,3,1,0.0],[4,8,1,4,1,0.0],
    [4,8,1,5,1,0.0],[4,8,1,6,1,0.0],[4,8,2,2,1,0.0],[4,8,2,3,1,0.0],[4,8,2,4,1,0.0],[4,8,0,2,2,0.0],[4,8,0,3,2,0.0],[4,8,0,4,2,0.0],
    [4,8,0,5,2,0.0],[4,8,0,6,2,0.0],[4,8,1,0,2,0.0],[4,8,1,2,2,0.0],[4,8,1,3,2,0.0],[4,8,1,4,2,0.0],[4,8,1,5,2,0.0],[4,8,1,6,2,0.0],
    [4,8,1,8,2,0.0],[4,8,2,2,2,0.0],[4,8,2,3,2,0.0],[4,8,2,4,2,0.0],[4,8,2,5,2,0.0],[4,8,2,6,2,0.0],[4,8,0,2,3,0.0],[4,8,0,3,3,0.0],
    [4,8,0,4,3,0.0],[4,8,1,2,3,0.0],[4,8,1,3,3,0.0],[4,8,1,4,3,0.0],[4,8,1,5,3,0.0],[4,8,1,6,3,0.0],[4,8,2,4,3,0.0],[4,8,2,5,3,0.0],
    [4,8,2,6,3,0.0],[4,8,0,0,4,27.8],[4,8,0,2,4,0.0],[4,8,0,4,4,0.0],[4,8,1,2,4,0.0],[4,8,1,4,4,4.2],[4,8,1,6,4,0.0],[4,8,2,4,4,0.0],
    [4,8,2,6,4,0.0],[4,8,2,8,4,0.0],[2,5,0,1,0,0.0],[2,5,0,2,0,0.0],[2,5,0,3,0,0.0],[2,5,0,4,0,0.0],[2,5,0,5,0,0.0],[2,5,1,0,0,0.0],
    [2,5,1,1,0,0.0],[2,5,1,2,0,0.0],[2,5,1,3,0,0.0],[2,5,1,4,0,0.0],[2,5,0,0,1,0.0],[2,5,0,1,1,0.0],[2,5,0,2,1,0.0],[2,5,0,3,1,0.0],
    [2,5,0,4,1,0.0],[2,5,1,1,1,0.0],[2,5,1,2,1,0.0],[2,5,1,3,1,0.0],[2,5,1,4,1,0.0],[2,5,1,5,1,0.0],[2,5,0,0,2,0.0],[2,5,0,1,2,0.0],
    [2,5,0,2,2,0.0],[2,5,0,3,2,0.0],[2,5,1,2,2,0.0],[2,5,1,3,2,0.0],[2,5,1,4,2,0.0],[2,5,1,5,2,0.0],[2,6,0,0,0,0.0],[2,6,0,1,0,0.0],
    [2,6,0,2,0,0.0],[2,6,0,3,0,0.0],[2,6,0,4,0,0.0],[2,6,0,5,0,0.0],[2,6,0,6,0,0.0],[2,6,1,0,0,0.0],[2,6,1,1,0,0.0],[2,6,1,2,0,0.0],
    [2,6,1,3,0,0.0],[2,6,1,4,0,0.0],[2,6,1,5,0,0.0],[2,6,1,6,0,0.0],[2,6,0,0,1,0.0],[2,6,0,1,1,0.0],[2,6,0,2,1,0.0],[2,6,0,3,1,0.0],
    [2,6,0,4,1,0.0],[2,6,0,5,1,0.0],[2,6,1,1,1,0.0],[2,6,1,2,1,0.0],[2,6,1,3,1,0.0],[2,6,1,4,1,0.0],[2,6,1,5,1,0.0],[2,6,1,6,1,0.0],
    [2,6,0,0,2,0.0],[2,6,0,1,2,0.0],[2,6,0,2,2,0.0],[2,6,0,3,2,0.0],[2,6,0,4,2,0.0],[2,6,1,2,2,0.0],[2,6,1,3,2,0.0],[2,6,1,4,2,0.0],
    [2,6,1,5,2,0.0],[2,6,1,6,2,0.0],[2,7,0,2,0,0.0],[2,7,0,3,0,0.0],[2,7,0,4,0,0.0],[2,7,0,5,0,0.0],[2,7,0,6,0,0.0],[2,7,1,1,0,0.0],
    [2,7,1,2,0,0.0],[2,7,1,3,0,0.0],[2,7,1,4,0,0.0],[2,7,1,5,0,0.0],[2,7,0,1,1,0.0],[2,7,0,2,1,0.0],[2,7,0,3,1,0.0],[2,7,0,4,1,0.0],
    [2,7,0,5,1,0.0],[2,7,0,6,1,0.0],[2,7,1,1,1,0.0],[2,7,1,2,1,0.0],[2,7,1,3,1,0.0],[2,7,1,4,1,0.0],[2,7,1,5,1,0.0],[2,7,1,6,1,0.0],
    [2,7,0,1,2,0.0],[2,7,0,2,2,0.0],[2,7,0,3,2,0.0],[2,7,0,4,2,0.0],[2,7,1,3,2,0.0],[2,7,1,4,2,0.0],[2,7,1,5,2,0.0],[2,7,1,6,2,0.0],
    [2,8,0,2,0,0.0],[2,8,0,4,0,0.0],[2,8,0,5,0,0.0],[2,8,0,6,0,0.0],[2,8,0,8,0,0.0],[2,8,1,0,0,0.0],[2,8,1,2,0,0.0],[2,8,1,3,0,0.0],
    [2,8,1,4,0,0.0],[2,8,1,6,0,0.0],[2,8,0,2,1,0.0],[2,8,0,3,1,0.0],[2,8,0,4,1,0.0],[2,8,0,5,1,0.0],[2,8,0,6,1,0.0],[2,8,1,2,1,0.0],
    [2,8,1,3,1,0.0],[2,8,1,4,1,0.0],[2,8,1,5,1,0.0],[2,8,1,6,1,0.0],[2,8,0,0,2,0.0],[2,8,0,2,2,0.0],[2,8,0,3,2,0.0],[2,8,0,4,2,0.0],
    [2,8,0,6,2,0.0],[2,8,1,2,2,0.0],[2,8,1,4,2,0.0],[2,8,1,5,2,0.0],[2,8,1,6,2,0.0],[2,8,1,8,2,0.0],[6,2,0,0,0,0.0],[6,2,0,1,0,0.0],
    [6,2,0,2,0,0.0],[6,2,1,0,0,0.0],[6,2,1,1,0,0.0],[6,2,1,2,0,0.0],[6,2,2,0,0,0.0],[6,2,2,1,0,0.0],[6,2,2,2,0,0.0],[6,2,3,0,0,0.0],
    [6,2,3,1,0,0.0],[6,2,3,2,0,0.0],[6,2,0,0,1,0.0],[6,2,0,1,1,0.0],[6,2,1,0,1,0.0],[6,2,1,1,1,0.0],[6,2,1,2,1,0.0],[6,2,2,0,1,0.0],
    [6,2,2,1,1,0.0],[6,2,2,2,1,0.0],[6,2,3,1,1,0.0],[6,2,3,2,1,0.0],[6,2,0,0,2,0.0],[6,2,1,0,2,0.0],[6,2,1,1,2,0.0],[6,2,1,2,2,0.0],
    [6,2,2,0,2,0.0],[6,2,2,1,2,0.0],[6,2,2,2,2,0.0],[6,2,3,2,2,0.0],[6,3,0,2,0,0.0],[6,3,0,3,0,0.0],[6,3,1,1,0,0.0],[6,3,1,2,0,0.0],
    [6,3,1,3,0,0.0],[6,3,2,0,0,0.0],[6,3,2,1,0,0.0],[6,3,2,2,0,0.0],[6,3,3,0,0,0.0],[6,3,3,1,0,0.0],[6,3,0,1,1,0.0],[6,3,0,2,1,0.0],
    [6,3,1,0,1,0.0],[6,3,1,1,1,0.0],[6,3,1,2,1,1.4],[6,3,1,3,1,0.0],[6,3,2,0,1,0.0],[6,3,2,1,1,0.0],[6,3,2,2,1,0.0],[6,3,2,3,1,0.0],
    [6,3,3,1,1,0.0],[6,3,3,2,1,0.0],[6,3,0,0,2,0.0],[6,3,0,1,2,0.0],[6,3,1,0,2,4.2],[6,3,1,1,2,0.0],[6,3,1,2,2,6.9],[6,3,2,1,2,1.4],
    [6,3,2,2,2,0.0],[6,3,2,3,2,4.2],[6,3,3,2,2,0.0],[6,3,3,3,2,0.0],[6,3,0,0,3,0.0],[6,3,1,1,3,0.0],[6,3,2,2,3,0.0],[6,3,3,3,3,0.0],
    [6,7,0,6,0,0.0],[6,7,1,4,0,0.0],[6,7,1,5,0,0.0],[6,7,2,2,0,0.0],[6,7,2,3,0,0.0],[6,7,3,1,0,0.0],[6,7,0,4,1,0.0],[6,7,0,5,1,0.0],
    [6,7,0,6,1,0.0],[6,7,1,2,1,0.0],[6,7,1,3,1,0.0],[6,7,1,4,1,0.0],[6,7,1,5,1,0.0],[6,7,1,6,1,0.0],[6,7,2,1,1,0.0],[6,7,2,2,1,0.0],
    [6,7,2,3,1,0.0],[6,7,2,4,1,0.0],[6,7,2,5,1,0.0],[6,7,3,1,1,0.0],[6,7,3,2,1,0.0],[6,7,3,3,1,0.0],[6,7,0,3,2,0.0],[6,7,0,4,2,0.0],
    [6,7,0,5,2,0.0],[6,7,1,1,2,0.0],[6,7,1,2,2,0.0],[6,7,1,3,2,0.0],[6,7,1,4,2,0.0],[6,7,1,5,2,0.0],[6,7,1,6,2,0.0],[6,7,2,1,2,0.0],
    [6,7,2,2,2,0.0],[6,7,2,3,2,0.0],[6,7,2,4,2,0.0],[6,7,2,5,2,0.0],[6,7,2,6,2,0.0],[6,7,3,2,2,0.0],[6,7,3,3,2,0.0],[6,7,3,4,2,0.0],
    [6,7,0,2,3,0.0],[6,7,0,3,3,0.0],[6,7,0,4,3,0.0],[6,7,1,1,3,1.3],[6,7,1,2,3,0.4],[6,7,1,3,3,0.0],[6,7,1,4,3,0.0],[6,7,1,5,3,0.0],
    [6,7,1,6,3,0.0],[6,7,2,1,3,0.0],[6,7,2,2,3,0.0],[6,7,2,3,3,0.2],[6,7,2,4,3,0.0],[6,7,2,5,3,0.0],[6,7,2,6,3,0.0],[6,7,3,3,3,0.0],
    [6,7,3,4,3,0.0],[6,7,3,5,3,0.0],[6,7,0,1,4,8.3],[6,7,0,2,4,0.0],[6,7,0,3,4,0.0],[6,7,1,1,4,0.0],[6,7,1,2,4,7.6],[6,7,1,3,4,2.2],
    [6,7,1,4,4,0.0],[6,7,1,5,4,0.0],[6,7,2,2,4,0.0],[6,7,2,3,4,1.3],[6,7,2,4,4,0.0],[6,7,2,5,4,0.0],[6,7,2,6,4,0.0],[6,7,3,4,4,0.0],
    [6,7,3,5,4,0.0],[6,7,3,6,4,0.0],[6,7,0,1,5,0.0],[6,7,0,2,5,8.3],[6,7,1,1,5,0.0],[6,7,1,2,5,12.5],[6,7,1,3,5,3.1],[6,7,1,4,5,0.0],
    [6,7,2,3,5,6.2],[6,7,2,4,5,0.0],[6,7,2,5,5,0.0],[6,7,2,6,5,0.0],[6,7,3,5,5,0.0],[6,7,3,6,5,0.0],[6,8,0,6,0,0.0],[6,8,0,8,0,0.0],
    [6,8,1,4,0,0.0],[6,8,1,6,0,0.0],[6,8,2,2,0,0.0],[6,8,2,4,0,0.0],[6,8,3,0,0,0.0],[6,8,3,2,0,0.0],[6,8,0,6,1,0.0],[6,8,1,4,1,0.0],
    [6,8,1,6,1,0.0],[6,8,2,2,1,0.0],[6,8,2,4,1,0.0],[6,8,3,2,1,0.0],[6,8,0,4,2,0.0],[6,8,0,5,2,0.0],[6,8,0,6,2,0.0],[6,8,1,2,2,0.0],
    [6,8,1,3,2,0.0],[6,8,1,4,2,0.0],[6,8,1,5,2,0.0],[6,8,1,6,2,0.0],[6,8,1,8,2,0.0],[6,8,2,0,2,0.0],[6,8,2,2,2,0.0],[6,8,2,3,2,0.0],
    [6,8,2,4,2,0.0],[6,8,2,5,2,0.0],[6,8,2,6,2,0.0],[6,8,3,2,2,0.0],[6,8,3,3,2,0.0],[6,8,3,4,2,0.0],[6,8,0,3,3,0.0],[6,8,0,4,3,0.0],
    [6,8,0,5,3,0.0],[6,8,1,2,3,0.0],[6,8,1,3,3,0.0],[6,8,1,4,3,0.0],[6,8,1,5,3,0.0],[6,8,1,6,3,0.0],[6,8,2,2,3,0.0],[6,8,2,3,3,0.0],
    [6,8,2,4,3,0.0],[6,8,2,5,3,0.0],[6,8,2,6,3,0.0],[6,8,3,3,3,0.0],[6,8,3,4,3,0.0],[6,8,3,5,3,0.0],[6,8,0,2,4,0.0],[6,8,0,3,4,0.0],
    [6,8,0,4,4,0.0],[6,8,1,0,4,0.0],[6,8,1,2,4,0.0],[6,8,1,3,4,0.0],[6,8,1,4,4,0.0],[6,8,1,5,4,0.0],[6,8,1,6,4,0.0],[6,8,2,2,4,0.0],
    [6,8,2,3,4,0.0],[6,8,2,4,4,0.0],[6,8,2,5,4,0.0],[6,8,2,6,4,0.0],[6,8,2,8,4,0.0],[6,8,3,4,4,0.0],[6,8,3,5,4,0.0],[6,8,3,6,4,0.0],
    [6,8,0,2,5,0.0],[6,8,1,2,5,0.0],[6,8,1,4,5,0.0],[6,8,2,4,5,0.0],[6,8,2,6,5,0.0],[6,8,3,6,5,0.0],[6,8,0,0,6,50.0],[6,8,0,2,6,0.0],
    [6,8,1,2,6,0.0],[6,8,1,4,6,0.0],[6,8,2,4,6,0.0],[6,8,2,6,6,0.0],[6,8,3,6,6,0.0],[6,8,3,8,6,0.0],[8,2,0,2,0,0.0],[8,2,1,0,0,0.0],
    [8,2,1,1,0,0.0],[8,2,1,2,0,0.0],[8,2,2,0,0,0.0],[8,2,2,1,0,0.0],[8,2,2,2,0,0.0],[8,2,3,0,0,0.0],[8,2,3,1,0,0.0],[8,2,3,2,0,0.0],
    [8,2,4,0,0,0.0],[8,2,0,1,1,0.0],[8,2,1,0,1,0.0],[8,2,1,1,1,0.0],[8,2,1,2,1,0.0],[8,2,2,0,1,0.0],[8,2,2,1,1,0.0],[8,2,2,2,1,0.0],
    [8,2,3,0,1,0.0],[8,2,3,1,1,0.0],[8,2,3,2,1,0.0],[8,2,4,1,1,0.0],[8,2,0,0,2,0.0],[8,2,1,0,2,0.0],[8,2,1,1,2,0.0],[8,2,1,2,2,0.0],
    [8,2,2,0,2,0.0],[8,2,2,1,2,0.0],[8,2,2,2,2,0.0],[8,2,3,0,2,0.0],[8,2,3,1,2,0.0],[8,2,3,2,2,0.0],[8,2,4,2,2,0.0],[8,3,0,3,0,0.0],
    [8,3,1,2,0,0.0],[8,3,1,3,0,0.0],[8,3,2,1,0,0.0],[8,3,2,2,0,0.0],[8,3,3,0,0,0.0],[8,3,3,1,0,0.0],[8,3,4,0,0,0.0],[8,3,0,2,1,0.0],
    [8,3,1,1,1,0.0],[8,3,1,2,1,0.0],[8,3,1,3,1,0.0],[8,3,2,0,1,0.0],[8,3,2,1,1,0.0],[8,3,2,2,1,0.0],[8,3,2,3,1,0.0],[8,3,3,0,1,0.0],
    [8,3,3,1,1,0.0],[8,3,3,2,1,0.0],[8,3,4,1,1,0.0],[8,3,0,1,2,0.0],[8,3,1,0,2,0.0],[8,3,1,1,2,0.0],[8,3,1,2,2,0.0],[8,3,2,0,2,0.0],
    [8,3,2,1,2,0.0],[8,3,2,2,2,0.0],[8,3,2,3,2,0.0],[8,3,3,1,2,0.0],[8,3,3,2,2,0.0],[8,3,3,3,2,0.0],[8,3,4,2,2,0.0],[8,3,0,0,3,0.0],
    [8,3,1,0,3,0.0],[8,3,1,1,3,0.0],[8,3,2,1,3,0.0],[8,3,2,2,3,0.0],[8,3,3,2,3,0.0],[8,3,3,3,3,0.0],[8,3,4,3,3,0.0],[8,4,0,4,0,0.0],
    [8,4,1,2,0,0.0],[8,4,1,3,0,0.0],[8,4,1,4,0,0.0],[8,4,2,0,0,0.0],[8,4,2,1,0,0.0],[8,4,2,2,0,0.0],[8,4,2,3,0,0.0],[8,4,2,4,0,0.0],
    [8,4,3,0,0,0.0],[8,4,3,1,0,0.0],[8,4,3,2,0,0.0],[8,4,4,0,0,0.0],[8,4,0,3,1,0.0],[8,4,1,1,1,0.0],[8,4,1,2,1,0.0],[8,4,1,3,1,0.0],
    [8,4,1,4,1,0.0],[8,4,2,0,1,0.0],[8,4,2,1,1,0.0],[8,4,2,2,1,0.0],[8,4,2,3,1,0.0],[8,4,2,4,1,0.0],[8,4,3,0,1,0.0],[8,4,3,1,1,0.0],
    [8,4,3,2,1,0.0],[8,4,3,3,1,0.0],[8,4,4,1,1,0.0],[8,4,0,2,2,0.0],[8,4,1,0,2,0.0],[8,4,1,1,2,0.0],[8,4,1,2,2,0.0],[8,4,1,3,2,0.0],
    [8,4,1,4,2,0.0],[8,4,2,0,2,0.0],[8,4,2,1,2,0.0],[8,4,2,2,2,0.0],[8,4,2,3,2,0.0],[8,4,2,4,2,0.0],[8,4,3,0,2,0.0],[8,4,3,1,2,0.0],
    [8,4,3,2,2,0.0],[8,4,3,3,2,0.0],[8,4,3,4,2,0.0],[8,4,4,2,2,0.0],[8,4,0,1,3,0.0],[8,4,1,0,3,0.0],[8,4,1,1,3,0.0],[8,4,1,2,3,0.0],
    [8,4,1,3,3,0.0],[8,4,2,0,3,0.0],[8,4,2,1,3,0.0],[8,4,2,2,3,0.0],[8,4,2,3,3,0.0],[8,4,2,4,3,0.0],[8,4,3,1,3,0.0],[8,4,3,2,3,0.0],
    [8,4,3,3,3,0.0],[8,4,3,4,3,0.0],[8,4,4,3,3,0.0],[8,4,0,0,4,0.0],[8,4,1,0,4,0.0],[8,4,1,1,4,0.0],[8,4,1,2,4,0.0],[8,4,2,0,4,0.0],
    [8,4,2,1,4,0.0],[8,4,2,2,4,0.0],[8,4,2,3,4,0.0],[8,4,2,4,4,0.0],[8,4,3,2,4,0.0],[8,4,3,3,4,0.0],[8,4,3,4,4,0.0],[8,4,4,4,4,0.0],
    [8,5,0,5,0,0.0],[8,5,1,3,0,0.0],[8,5,1,4,0,0.0],[8,5,2,2,0,0.0],[8,5,2,3,0,0.0],[8,5,3,1,0,0.0],[8,5,3,2,0,0.0],[8,5,4,0,0,0.0],
    [8,5,0,4,1,0.0],[8,5,1,2,1,0.0],[8,5,1,3,1,0.0],[8,5,1,4,1,0.0],[8,5,1,5,1,0.0],[8,5,2,1,1,0.0],[8,5,2,2,1,0.0],[8,5,2,3,1,0.0],
    [8,5,2,4,1,0.0],[8,5,3,0,1,0.0],[8,5,3,1,1,0.0],[8,5,3,2,1,0.0],[8,5,3,3,1,0.0],[8,5,4,1,1,0.0],[8,5,0,3,2,0.0],[8,5,1,1,2,0.0],
    [8,5,1,2,2,0.0],[8,5,1,3,2,0.0],[8,5,1,4,2,0.0],[8,5,1,5,2,0.0],[8,5,2,0,2,0.0],[8,5,2,1,2,0.0],[8,5,2,2,2,0.0],[8,5,2,3,2,0.0],
    [8,5,2,4,2,0.0],[8,5,2,5,2,0.0],[8,5,3,0,2,0.0],[8,5,3,1,2,0.0],[8,5,3,2,2,0.0],[8,5,3,3,2,0.0],[8,5,3,4,2,0.0],[8,5,4,2,2,0.0],
    [8,5,0,2,3,0.0],[8,5,1,0,3,0.0],[8,5,1,1,3,0.0],[8,5,1,2,3,0.0],[8,5,1,3,3,0.0],[8,5,1,4,3,0.0],[8,5,2,0,3,0.0],[8,5,2,1,3,0.0],
    [8,5,2,2,3,0.0],[8,5,2,3,3,0.0],[8,5,2,4,3,0.0],[8,5,2,5,3,0.0],[8,5,3,1,3,0.0],[8,5,3,2,3,0.0],[8,5,3,3,3,0.0],[8,5,3,4,3,0.0],
    [8,5,3,5,3,0.0],[8,5,4,3,3,0.0],[8,5,0,1,4,0.0],[8,5,1,0,4,0.0],[8,5,1,1,4,3.5],[8,5,1,2,4,0.0],[8,5,1,3,4,0.0],[8,5,2,1,4,0.0],
    [8,5,2,2,4,0.0],[8,5,2,3,4,1.0],[8,5,2,4,4,0.0],[8,5,3,2,4,0.0],[8,5,3,3,4,0.0],[8,5,3,4,4,0.0],[8,5,3,5,4,0.0],[8,5,4,4,4,0.0],
    [8,5,0,0,5,0.0],[8,5,1,1,5,0.0],[8,5,1,2,5,0.0],[8,5,2,2,5,0.0],[8,5,2,3,5,0.0],[8,5,3,3,5,0.0],[8,5,3,4,5,0.0],[8,5,4,5,5,0.0],
    [8,6,0,6,0,0.0],[8,6,1,4,0,0.0],[8,6,1,5,0,0.0],[8,6,1,6,0,0.0],[8,6,2,2,0,0.0],[8,6,2,3,0,0.0],[8,6,2,4,0,0.0],[8,6,3,0,0,0.0],
    [8,6,3,1,0,0.0],[8,6,3,2,0,0.0],[8,6,4,0,0,0.0],[8,6,0,5,1,0.0],[8,6,1,3,1,0.0],[8,6,1,4,1,0.0],[8,6,1,5,1,0.0],[8,6,1,6,1,0.0],
    [8,6,2,1,1,0.0],[8,6,2,2,1,0.0],[8,6,2,3,1,0.0],[8,6,2,4,1,0.0],[8,6,2,5,1,0.0],[8,6,3,0,1,0.0],[8,6,3,1,1,0.0],[8,6,3,2,1,0.0],
    [8,6,3,3,1,0.0],[8,6,4,1,1,0.0],[8,6,0,4,2,0.0],[8,6,1,2,2,0.0],[8,6,1,3,2,0.0],[8,6,1,4,2,0.0],[8,6,1,5,2,0.0],[8,6,1,6,2,0.0],
    [8,6,2,0,2,0.0],[8,6,2,1,2,0.0],[8,6,2,2,2,0.0],[8,6,2,3,2,0.0],[8,6,2,4,2,0.0],[8,6,2,5,2,0.0],[8,6,2,6,2,0.0],[8,6,3,0,2,0.0],
    [8,6,3,1,2,0.0],[8,6,3,2,2,0.0],[8,6,3,3,2,0.0],[8,6,3,4,2,0.0],[8,6,4,2,2,0.0],[8,6,0,3,3,0.0],[8,6,1,1,3,0.0],[8,6,1,2,3,1.6],
    [8,6,1,3,3,0.0],[8,6,1,4,3,0.0],[8,6,1,5,3,0.0],[8,6,2,0,3,0.0],[8,6,2,1,3,0.0],[8,6,2,2,3,0.0],[8,6,2,3,3,0.0],[8,6,2,4,3,0.7],
    [8,6,2,5,3,0.0],[8,6,2,6,3,0.0],[8,6,3,1,3,0.0],[8,6,3,2,3,0.0],[8,6,3,3,3,0.0],[8,6,3,4,3,0.0],[8,6,3,5,3,0.0],[8,6,4,3,3,0.0],
    [8,6,0,2,4,0.0],[8,6,1,0,4,0.0],[8,6,1,1,4,0.0],[8,6,1,2,4,1.9],[8,6,1,3,4,0.0],[8,6,1,4,4,0.0],[8,6,2,0,4,0.0],[8,6,2,1,4,0.0],
    [8,6,2,2,4,0.0],[8,6,2,3,4,1.0],[8,6,2,4,4,1.8],[8,6,2,5,4,0.0],[8,6,2,6,4,0.0],[8,6,3,2,4,0.0],[8,6,3,3,4,0.0],[8,6,3,4,4,0.0],
    [8,6,3,5,4,0.0],[8,6,3,6,4,0.0],[8,6,4,4,4,0.0],[8,6,0,1,5,0.0],[8,6,1,0,5,0.0],[8,6,1,1,5,0.0],[8,6,1,2,5,5.3],[8,6,1,3,5,0.0],
    [8,6,2,1,5,22.2],[8,6,2,2,5,0.0],[8,6,2,3,5,0.0],[8,6,2,4,5,6.5],[8,6,2,5,5,22.2],[8,6,3,3,5,0.0],[8,6,3,4,5,0.0],[8,6,3,5,5,0.0],
    [8,6,3,6,5,0.0],[8,6,4,5,5,0.0],[8,6,0,0,6,0.0],[8,6,1,0,6,0.0],[8,6,1,1,6,0.0],[8,6,1,2,6,0.0],[8,6,2,2,6,0.0],[8,6,2,3,6,0.0],
    [8,6,2,4,6,0.0],[8,6,3,4,6,0.0],[8,6,3,5,6,0.0],[8,6,3,6,6,0.0],[8,6,4,6,6,0.0],[8,8,0,8,0,0.0],[8,8,2,4,0,0.0],[8,8,4,0,0,0.0],
    [8,8,1,6,1,0.0],[8,8,3,2,1,0.0],[8,8,0,6,2,0.0],[8,8,1,4,2,0.0],[8,8,1,6,2,0.0],[8,8,1,8,2,0.0],[8,8,2,2,2,0.0],[8,8,2,4,2,2.5],
    [8,8,2,6,2,0.0],[8,8,3,0,2,0.0],[8,8,3,2,2,0.0],[8,8,3,4,2,0.0],[8,8,4,2,2,0.0],[8,8,0,5,3,0.0],[8,8,1,3,3,0.0],[8,8,1,4,3,0.0],
    [8,8,1,5,3,0.0],[8,8,1,6,3,0.0],[8,8,2,2,3,0.0],[8,8,2,3,3,0.0],[8,8,2,4,3,0.0],[8,8,2,5,3,0.0],[8,8,2,6,3,0.0],[8,8,3,2,3,0.0],
    [8,8,3,3,3,0.0],[8,8,3,4,3,0.0],[8,8,3,5,3,0.0],[8,8,4,3,3,0.0],[8,8,0,4,4,0.0],[8,8,1,2,4,0.0],[8,8,1,3,4,0.0],[8,8,1,4,4,0.0],
    [8,8,1,5,4,0.0],[8,8,1,6,4,0.0],[8,8,2,0,4,0.0],[8,8,2,2,4,0.0],[8,8,2,3,4,0.0],[8,8,2,4,4,3.4],[8,8,2,5,4,0.0],[8,8,2,6,4,0.0],
    [8,8,2,8,4,0.0],[8,8,3,2,4,0.0],[8,8,3,3,4,0.0],[8,8,3,4,4,0.0],[8,8,3,5,4,0.0],[8,8,3,6,4,0.0],[8,8,4,4,4,0.0],[8,8,0,3,5,0.0],
    [8,8,1,2,5,0.0],[8,8,1,3,5,0.0],[8,8,1,4,5,0.0],[8,8,1,5,5,0.0],[8,8,2,2,5,0.0],[8,8,2,3,5,0.0],[8,8,2,4,5,0.0],[8,8,2,5,5,0.0],
    [8,8,2,6,5,0.0],[8,8,3,3,5,0.0],[8,8,3,4,5,10.0],[8,8,3,5,5,0.0],[8,8,3,6,5,14.3],[8,8,4,5,5,0.0],[8,8,0,2,6,0.0],[8,8,1,0,6,0.0],
    [8,8,1,2,6,0.0],[8,8,1,4,6,25.0],[8,8,2,2,6,0.0],[8,8,2,4,6,15.0],[8,8,2,6,6,0.0],[8,8,3,4,6,25.0],[8,8,3,6,6,0.0],[8,8,3,8,6,0.0],
    [8,8,4,6,6,0.0],[8,8,1,2,7,0.0],[8,8,3,6,7,0.0],[8,8,0,0,8,100.0],[8,8,2,4,8,100.0],[8,8,4,8,8,100.0],[0,2,0,0,0,0.0],[0,2,0,1,0,100.0],
    [0,2,0,2,0,0.0],[0,3,0,0,0,0.0],[0,3,0,1,0,0.0],[0,3,0,2,0,0.0],[0,3,0,3,0,0.0],[0,4,0,0,0,0.0],[0,4,0,1,0,0.0],[0,4,0,2,0,0.0],
    [0,4,0,3,0,0.0],[0,4,0,4,0,0.0],[0,5,0,0,0,0.0],[0,5,0,1,0,0.0],[0,5,0,2,0,0.0],[0,5,0,3,0,0.0],[0,5,0,4,0,0.0],[0,5,0,5,0,0.0],
    [0,6,0,0,0,0.0],[0,6,0,1,0,0.0],[0,6,0,2,0,0.0],[0,6,0,3,0,0.0],[0,6,0,4,0,0.0],[0,6,0,5,0,0.0],[0,6,0,6,0,0.0],[0,7,0,1,0,0.0],
    [0,7,0,2,0,0.0],[0,7,0,3,0,0.0],[0,7,0,4,0,0.0],[0,7,0,5,0,0.0],[0,7,0,6,0,0.0],[0,8,0,0,0,0.0],[0,8,0,2,0,0.0],[0,8,0,3,0,0.0],
    [0,8,0,4,0,0.0],[0,8,0,5,0,0.0],[0,8,0,6,0,0.0],[0,8,0,8,0,0.0],[2,0,0,0,0,50.0],[2,0,1,0,0,0.0],[4,0,0,0,0,27.8],[4,0,1,0,0,8.3],
    [4,0,2,0,0,0.0],[6,0,0,0,0,0.0],[6,0,1,0,0,0.0],[6,0,2,0,0,0.0],[6,0,3,0,0,0.0],[8,0,0,0,0,0.0],[8,0,1,0,0,0.0],[8,0,2,0,0,0.0],
    [8,0,3,0,0,0.0],[8,0,4,0,0,0.0]
],
};
const PAIR_ARM_5 = new Map();
for (const [drE, drC, arE, arC, pair, prob] of PAIR_ARM_RAW_DATA["5"]) {
    PAIR_ARM_5.set(`${drE}e${drC}c_${arE}e${arC}c_${pair}`, prob);
}
const PROB_THRESHOLDS = ["10", "20", "30", "40", "50", "60", "70", "80", "90", "100"];

// 設定(手数・方式)での確率。片側(normal / inverse)ぶん。
//  5手: 実測の% (データなしは null)
//  6手・7手: シートの10%刻みのうち、条件を満たす最大の% (どれも満たさなければ 0)
function probSideOk(drm, arm, pair, moves, mode, threshold) {
    if (mode=="pair") {
        const minPair = PROB_FILTER_DATA.pairs[moves][threshold][drm];
        return minPair!==undefined && minPair!==null && pair>=minPair;
    }
    const e = PROB_FILTER_DATA.arm[moves][threshold][drm];
    if (e=="n") {
        return true;
    }
    return !!e && pair>=e[0] && e[1].includes(arm);
}
function probSideValue(drm, arm, pair, setting) {
    if (setting.moves=="5") {
        const p = PAIR_ARM_5.get(`${drm}_${arm}_${pair}`);
        return p===undefined ? null : p;
    }
    let best = 0;
    for (const t of PROB_THRESHOLDS) {
        if (probSideOk(drm, arm, pair, setting.moves, setting.mode, t)) {
            best = +t;
        }
    }
    return best;
}

// 確率バッジ用の設定(フィルタのON/OFFに関係なく、選ばれている手数・方式を使う)。
let probSetting = {moves: "7", mode: "pair"};

function applyProbFilter(rzp, probFilter) {
    rzp.prob = {
        moves: +probSetting.moves,
        mode: probSetting.mode,
        normal: probSideValue(rzp.DRm, rzp.ARmNormal, rzp.ARPairNormal, probSetting),
        inverse: probSideValue(rzp.DRm, rzp.ARmInverse, rzp.ARPairInverse, probSetting),
    };
    if (!probFilter) {
        return true;
    }
    if (probFilter.moves=="5") {
        rzp.probFilterSides = ["normal", "inverse"].filter(side =>
            rzp.prob[side]!==null && rzp.prob[side]>=+probFilter.threshold);
        return rzp.probFilterSides.length>0;
    }
    const sides = [
        ["normal", rzp.ARmNormal, rzp.ARPairNormal],
        ["inverse", rzp.ARmInverse, rzp.ARPairInverse],
    ];
    let ok;
    if (probFilter.mode=="pair") {
        const minPair = PROB_FILTER_DATA.pairs[probFilter.moves][probFilter.threshold][rzp.DRm];
        ok = side => minPair!==undefined && minPair!==null && side[2]>=minPair;
    } else {
        const e = PROB_FILTER_DATA.arm[probFilter.moves][probFilter.threshold][rzp.DRm];
        if (e=="n") {
            // 0e0c: RZPの時点でDRが完成している。
            rzp.probFilterSides = ["normal", "inverse"];
            return true;
        }
        ok = side => !!e && side[2]>=e[0] && e[1].includes(side[1]);
    }
    rzp.probFilterSides = sides.filter(ok).map(s => s[0]);
    return rzp.probFilterSides.length>0;
}

function searchRZP(scramble, eos, maxDepth, niss, maxNum, specialRZPTypes = [], probFilter = null) {
    const scrambleTable = Cube.makeTable(scramble);
    const inverseTable = Cube.makeTable(reverse(scramble));

    const eoDepth = [];
    for (let d=0; d<=maxDepth; d++) {
        eoDepth[d] = [];
    }
    for (let eo of eos) {
        eoDepth[eo.normal.length+eo.inverse.length].push(eo);
    }

    const moveCands = {
        "F/B": [
            "F2",
            "B2",
            "R", "R2", "R'",
            "L", "L2", "L'",
            "U", "U2", "U'",
            "D", "D2", "D'",
        ],
        "R/L": [
            "F", "F2", "F'",
            "B", "B2", "B'",
            "R2",
            "L2",
            "U", "U2", "U'",
            "D", "D2", "D'",
        ],
        "U/D": [
            "F", "F2", "F'",
            "B", "B2", "B'",
            "R", "R2", "R'",
            "L", "L2", "L'",
            "U2",
            "D2",
        ],
    };
    const axisCands = {
        "F/B": ["U/D", "R/L"],
        "R/L": ["F/B", "U/D"],
        "U/D": ["R/L", "F/B"],
    };

    const cube = new Cube();

    const rzps = [];
    const normal = [];
    const inverse = [];

    function f2(depth, maxDepthN, rev, eo) {
        if (rzps.length>=maxNum) {
            return;
        }

        if (depth==maxDepthN) {
            for (let axis of axisCands[eo.axis]) {
                if (rzps.length>=maxNum) {
                    return;
                }

                const first = inverse.length==0?"":inverse[0];
                const last = normal.length==0?"":normal[normal.length-1];

                const cands = {
                    "U/D": 0,
                    "F/B": 0,
                    "R/L": 0,
                };
                delete cands[eo.axis];
                delete cands[axis];
                let cand;
                for (let c in cands) {
                    cand = c;
                }
                if (!((first=="" || first==cand[0]+"'" || first==cand[2]+"'") &&
                      (last=="" || last==cand[0] || last==cand[2]))) {
                    continue;
                }
                const be = cube.drBadEdge(axis), bc = cube.drBadCorner(axis);
                if ((be==0 && bc==0 ||
                     be==4 && bc==4 ||
                     be==2 && bc==3 ||
                     be==2 && bc==4 ||
                     specialRZPTypes.includes("6e4c") && be==6 && bc==4 ||
                     specialRZPTypes.includes("8e7c") && be==8 && bc==7 ||
                     specialRZPTypes.includes("8e8c") && be==8 && bc==8 ||
                     specialRZPTypes.includes("4e7c") && be==4 && bc==7 ||
                     specialRZPTypes.includes("6e3c") && be==6 && bc==3 ||
                     (specialRZPTypes.includes("4e5c_1") || specialRZPTypes.includes("4e5c_2") ||
                      specialRZPTypes.includes("4e5c_3") || specialRZPTypes.includes("4e5c_4")) &&
                     be==4 && bc==5 ||
                     (specialRZPTypes.includes("4e6c_1") || specialRZPTypes.includes("4e6c_2")) &&
                     be==4 && bc==6 ||
                     specialRZPTypes.some(t => t.startsWith("4e3c_")) &&
                     be==4 && bc==3)) {
                        const rzp = !rev ?
                            new RZP(scramble, eo, axis, normal, reverse(inverse), false) :
                            new RZP(scramble, eo, axis, reverse(inverse), normal, false);
                        if (applyProbFilter(rzp, probFilter)) {
                            rzps.push(rzp);
                            post({
                                type: "rzp",
                                rzp: rzp,
                            });
                        }
                }
            }
            return;
        }

        for (let m of moveCands[eo.axis]) {
            if (normal.length>0) {
                const last = normal[normal.length-1];
                if (m[0]==last[0] ||
                    m[0]=="F" && last[0]=="B" ||
                    m[0]=="R" && last[0]=="L" ||
                    m[0]=="U" && last[0]=="D") {
                    continue;
                }
            }
            if (normal.length==0 && m[0]==eo.lastMove()[0]) {
                continue;
            }

            cube.move(m);
            normal.push(m);

            f2(depth+1, maxDepthN, rev, eo);

            cube.undo();
            normal.pop();
        }
    }

    function f1(depth, maxDepthN, maxDepthI, rev, eo) {
        if (rzps.length>=maxNum) {
            return;
        }

        if (depth==maxDepthI) {
            if (inverse.length>0 && inverse[inverse.length-1][0]==eo.firstMove()[0]) {
                return;
            }

            for (let revI=0; revI<2; revI++) {
                if (revI==1 && eo.inverse.length==0) {
                    continue;
                }
                for (let revN=0; revN<2; revN++) {
                    if (revN==1 && eo.normal.length==0) {
                        continue;
                    }

                    if (!rev) {
                        if (revI==1) {
                            const m = eo.inverse[eo.inverse.length-1][0]+"2";
                            cube.move(m);
                            inverse.push(m);
                        }
                        for (let m of reverse(eo.inverse)) {
                            cube.move(m);
                        }
                        cube.moveTable(scrambleTable);
                        for (let m of eo.normal) {
                            cube.move(m);
                        }
                        if (revN==1) {
                            const m = eo.normal[eo.normal.length-1][0]+"2";
                            cube.move(m);
                            normal.push(m);
                        }
                    } else {
                        if (revN==1) {
                            const m = eo.normal[eo.normal.length-1][0]+"2";
                            cube.move(m);
                            inverse.push(m);
                        }
                        for (let m of reverse(eo.normal)) {
                            cube.move(m);
                        }
                        cube.moveTable(inverseTable);
                        for (let m of eo.inverse) {
                            cube.move(m);
                        }
                        if (revI==1) {
                            const m = eo.inverse[eo.inverse.length-1][0]+"2";
                            cube.move(m);
                            normal.push(m);
                        }
                    }

                    f2(0, maxDepthN, rev, eo);

                    if (!rev) {
                        if (revN==1) {
                            cube.undo();
                            normal.pop();
                        }
                        for (let m of eo.normal) {
                            cube.undo();
                        }
                        cube.moveTable(inverseTable);
                        for (let m of reverse(eo.inverse)) {
                            cube.undo(m);
                        }
                        if (revI==1) {
                            cube.undo();
                            inverse.pop();
                        }
                    } else {
                        if (revI==1) {
                            cube.undo();
                            normal.pop();
                        }
                        for (let m of eo.inverse) {
                            cube.undo();
                        }
                        cube.moveTable(scrambleTable);
                        for (let m of reverse(eo.normal)) {
                            cube.undo();
                        }
                        if (revN==1) {
                            cube.undo();
                            inverse.pop();
                        }
                    }
                }
            }
            return;
        }

        for (let m of moveCands[eo.axis]) {
            if (inverse.length>0) {
                const last = inverse[inverse.length-1];
                if (m[0]==last[0] ||
                    m[0]=="F" && last[0]=="B" ||
                    m[0]=="R" && last[0]=="L" ||
                    m[0]=="U" && last[0]=="D") {
                    continue;
                }
            }

            cube.move(m);
            inverse.push(m);

            f1(depth+1, maxDepthN, maxDepthI, rev, eo);

            cube.undo();
            inverse.pop();
        }
    }

    for (let depth=0; depth<=maxDepth; depth++) {
        if (rzps.length>=maxNum) {
            break;
        }
        post({
            type: "rzp_depth",
            depth: depth,
        });
        for (let d=0; d<=depth; d++) {
            for (let eo of eoDepth[d]) {
                const eoDepth = eo.normal.length+eo.inverse.length;
                for (let depthI=0; depthI<=depth-eoDepth; depthI++) {
                    const depthN = depth-eoDepth-depthI;
                    if (niss=="never" && depthI>0 ||
                        niss=="before" && depthN>0 && depthI>0) {
                        continue;
                    }

                    if (depthN>=depthI) {
                        f1(0, depthN, depthI, false, eo);
                    } else {
                        f1(0, depthI, depthN, true, eo);
                    }
                }
            }
        }
    }

    return rzps;
}

// ===== AR(Axis Reduction)=====
//  AR: DR 軸(d)の quarter turn を使わずに DR にできる状態。EO 軸 e、残りの軸 a とすると、
//  AR → DR は「a の quarter turn と half turn」(= a 軸 DR の手)だけで行う(例: R U2 R)。
//  判定: d の色のステッカーの並び(パターン)が、そろった状態から a 軸 DR の手で行けるものかどうか。
//  そのパターンの集合は 4900 通り、DR までは最大 9 手。パターンの距離 = AR → DR の最短手数。
const AR_GRAPH = {};
const AR_AXIS_FACES = {"U/D": [0, 5], "F/B": [2, 4], "R/L": [3, 1]};   // 面の番号(U L F R B D)
function arMovesOf(a) {
    const ms = [];
    for (const f of "UDFBRL") {
        const qt = (f=="U"||f=="D") ? a=="U/D" : (f=="F"||f=="B") ? a=="F/B" : a=="R/L";
        ms.push(f+"2");
        if (qt) ms.push(f, f+"'");
    }
    return ms;
}
function arGraph(d, a) {
    const key = d+a;
    if (AR_GRAPH[key]) return AR_GRAPH[key];
    const T = Cube.moveTable;
    const moves = arMovesOf(a);
    const solved = new Cube();
    const cols = AR_AXIS_FACES[d].map(f => solved.C[f*9+4]);
    const start = solved.C.map(x => cols.includes(x) ? 1 : 0);
    const id = new Map([[start.join(""), 0]]);
    const pats = [start], dist = [0];
    for (let i=0; i<pats.length; i++) {
        for (const m of moves) {
            const n = T[m].map(k => pats[i][k]);
            const k = n.join("");
            if (!id.has(k)) {
                id.set(k, pats.length);
                pats.push(n);
                dist.push(dist[i]+1);
            }
        }
    }
    const nb = new Int32Array(pats.length*moves.length);
    for (let i=0; i<pats.length; i++) {
        moves.forEach((m, mi) => { nb[i*moves.length+mi] = id.get(T[m].map(k => pats[i][k]).join("")); });
    }
    AR_GRAPH[key] = {id, dist, nb, moves, cols};
    return AR_GRAPH[key];
}
// 盤面のパターンの番号(AR でなければ -1)
function arNode(cube, d, a) {
    const g = arGraph(d, a);
    let k = "";
    for (let i=0; i<54; i++) k += g.cols.includes(cube.C[i]) ? "1" : "0";
    const v = g.id.get(k);
    return v===undefined ? -1 : v;
}

// EO → AR。RZP と同じく、深さは EO を含めた合計、NISS も同じ指定(never / before / always)。
function searchAR(scramble, eos, maxDepth, niss, maxNum, drMaxDepth) {
    const scrambleTable = Cube.makeTable(scramble);
    const inverseTable = Cube.makeTable(reverse(scramble));
    const eoDepth = [];
    for (let d=0; d<=maxDepth; d++) eoDepth[d] = [];
    for (const eo of eos) {
        const n = eo.normal.length+eo.inverse.length;
        if (n<=maxDepth) eoDepth[n].push(eo);
    }
    const moveCands = {
        "F/B": ["F2", "B2", "R", "R2", "R'", "L", "L2", "L'", "U", "U2", "U'", "D", "D2", "D'"],
        "R/L": ["F", "F2", "F'", "B", "B2", "B'", "R2", "L2", "U", "U2", "U'", "D", "D2", "D'"],
        "U/D": ["F", "F2", "F'", "B", "B2", "B'", "R", "R2", "R'", "L", "L2", "L'", "U2", "D2"],
    };
    const AXES = ["U/D", "F/B", "R/L"];
    const cube = new Cube();
    const ars = [];
    const seen = new Set();
    const normal = [], inverse = [];

    function leaf(rev, eo) {
        for (const d of AXES) {
            if (d==eo.axis || ars.length>=maxNum) continue;
            const a = AXES.find(x => x!=d && x!=eo.axis);
            const node = arNode(cube, d, a);
            if (node<0) continue;
            const dist = arGraph(d, a).dist[node];
            if (dist==0) continue;          // もう DR(RZP / DR の探索で見つかる)
            // AR の最後の手は d の quarter turn(それ以外の手で終わるなら、1手前ですでに AR)
            if (normal.length>0) {
                const last = normal[normal.length-1];
                if (!((last[0]==d[0] || last[0]==d[2]) && last[last.length-1]!="2")) continue;
            }
            const N = rev ? reverse(inverse) : normal, I = rev ? normal : reverse(inverse);
            const rzp = new RZP(scramble, eo, d, N, I, false);
            const total = rzp.moves+eo.moves;
            if (total+dist>drMaxDepth) continue;
            const key = eo.id+"|"+d+"|"+N.join(" ")+"|"+I.join(" ");
            if (seen.has(key)) continue;
            seen.add(key);
            rzp.ar = true;
            rzp.arAxis = a;
            rzp.arSide = rev ? "inverse" : "normal";
            rzp.arDist = dist;
            ars.push(rzp);
            post({type: "rzp", rzp});
        }
    }
    function f2(depth, maxDepthN, rev, eo) {
        if (ars.length>=maxNum) return;
        if (depth==maxDepthN) { leaf(rev, eo); return; }
        for (const m of moveCands[eo.axis]) {
            if (normal.length>0) {
                const last = normal[normal.length-1];
                if (m[0]==last[0] || m[0]=="F" && last[0]=="B" || m[0]=="R" && last[0]=="L" || m[0]=="U" && last[0]=="D") continue;
            }
            if (normal.length==0 && m[0]==eo.lastMove()[0]) continue;
            cube.move(m); normal.push(m);
            f2(depth+1, maxDepthN, rev, eo);
            cube.undo(); normal.pop();
        }
    }
    function f1(depth, maxDepthN, maxDepthI, rev, eo) {
        if (ars.length>=maxNum) return;
        if (depth==maxDepthI) {
            if (inverse.length>0 && inverse[inverse.length-1][0]==eo.firstMove()[0]) return;
            if (!rev) {
                for (const m of reverse(eo.inverse)) cube.move(m);
                cube.moveTable(scrambleTable);
                for (const m of eo.normal) cube.move(m);
            } else {
                for (const m of reverse(eo.normal)) cube.move(m);
                cube.moveTable(inverseTable);
                for (const m of eo.inverse) cube.move(m);
            }
            f2(0, maxDepthN, rev, eo);
            if (!rev) {
                for (const m of eo.normal) cube.undo();
                cube.moveTable(inverseTable);
                for (const m of eo.inverse) cube.undo();
            } else {
                for (const m of eo.inverse) cube.undo();
                cube.moveTable(scrambleTable);
                for (const m of eo.normal) cube.undo();
            }
            return;
        }
        for (const m of moveCands[eo.axis]) {
            if (inverse.length>0) {
                const last = inverse[inverse.length-1];
                if (m[0]==last[0] || m[0]=="F" && last[0]=="B" || m[0]=="R" && last[0]=="L" || m[0]=="U" && last[0]=="D") continue;
            }
            cube.move(m); inverse.push(m);
            f1(depth+1, maxDepthN, maxDepthI, rev, eo);
            cube.undo(); inverse.pop();
        }
    }
    for (let depth=0; depth<=maxDepth && ars.length<maxNum; depth++) {
        for (let d=0; d<=depth; d++) {
            for (const eo of eoDepth[d] || []) {
                const ed = eo.normal.length+eo.inverse.length;
                for (let depthI=0; depthI<=depth-ed; depthI++) {
                    const depthN = depth-ed-depthI;
                    if (niss=="never" && depthI>0 || niss=="before" && depthN>0 && depthI>0) continue;
                    if (depthN>=depthI) f1(0, depthN, depthI, false, eo);
                    else f1(0, depthI, depthN, true, eo);
                }
            }
        }
    }
    return ars;
}

// DR を送る(finish を探し、DR case と手数のフィルターを通ったものだけ)。送ったら true
function emitDR(scramble, dr, maxFinishDepth, drCases, moveFilter) {
    if (drCases && !drCases.includes(dr.htrSubset)) return false;
    const finish = searchFinish(scramble, dr, maxFinishDepth);
    if (finish) {
        finish.stages = analyzeFinish(scramble, dr, finish.normal);
        const fn = finish.normal;
        finish.stages.cancelFirst = fn.length>0 && fn[0][0]==dr.lastMove()[0];
        finish.stages.cancelLast = fn.length>0 && fn[fn.length-1][0]==dr.firstMove()[0];
    }
    if (!passMoveFilter(finish, dr, moveFilter)) return false;
    post({type: "dr", dr});
    if (finish) {
        post({type: "finish", finish});
        if (deepList) deepList.push(finish);
    }
    else post({type: "finish_fail", finish: `> ${maxFinishDepth}`, dr});
    return true;
}

// AR → DR: AR の側で、a 軸 DR の手(a の quarter turn と half turn)だけで DR にする。
//  合計の手数の短い順に、DR max number 件まで。
function searchARDR(scramble, ars, maxDepth, maxNum, maxFinishDepth, drCases, moveFilter, extra) {
    let num = 0;
    const byBase = new Map();
    for (const ar of ars) {
        const base = ar.moves+ar.eo.moves;
        if (!byBase.has(base)) byBase.set(base, []);
        byBase.get(base).push(ar);
    }
    for (let depth=0; depth<=maxDepth && num<maxNum; depth++) {
        for (const [base, list] of [...byBase].sort((x, y) => x[0]-y[0])) {
            if (base>depth) continue;
            const len = depth-base;
            for (const ar of list) {
                if (num>=maxNum) break;
                if (len<ar.arDist || len>ar.arDist+extra) continue;
                const g = arGraph(ar.axis, ar.arAxis);
                const M = g.moves.length;
                const side = ar.arSide;
                const lastAR = side=="normal" ? ar.lastMove() : ar.firstMove();
                // AR の側の盤面からパターンの番号を求める
                const cube = new Cube();
                const seq = [...reverse(ar.inverse), ...reverse(ar.eo.inverse), ...scramble, ...ar.eo.normal, ...ar.normal];
                for (const m of (side=="normal" ? seq : reverse(seq))) cube.move(m);
                const start = arNode(cube, ar.axis, ar.arAxis);
                if (start<0) continue;
                const path = [];
                const dfs = (node, left) => {
                    if (num>=maxNum) return;
                    if (left==0) {
                        if (g.dist[node]!=0) return;
                        // 最後は a の quarter turn(時計回りにそろえる: X R が DR なら X R' も DR)
                        const lm = path[path.length-1];
                        if (lm[1]=="'" || lm[1]=="2") return;
                        const dr = side=="normal"
                            ? new DR(scramble, ar, [...path], [])
                            : new DR(scramble, ar, [], [...path]);
                        if (emitDR(scramble, dr, maxFinishDepth, drCases, moveFilter)) num++;
                        return;
                    }
                    if (g.dist[node]>left) return;
                    for (let mi=0; mi<M; mi++) {
                        const m = g.moves[mi];
                        const prev = path.length>0 ? path[path.length-1] : lastAR;
                        if (prev && (m[0]==prev[0] ||
                            (path.length>0 && (m[0]=="F" && prev[0]=="B" || m[0]=="R" && prev[0]=="L" || m[0]=="U" && prev[0]=="D")))) continue;
                        path.push(m);
                        dfs(g.nb[node*M+mi], left-1);
                        path.pop();
                    }
                };
                dfs(start, len);
            }
        }
    }
    return num;
}

class DR {
    static id = 0;

    constructor(scramble, rzp, normal, inverse) {
        this.id = ""+DR.id;
        DR.id++;

        this.rzp = rzp;
        this.axis = rzp.axis;
        this.normal = [...normal];
        this.inverse = [...inverse];

        this.moves = normal.length+inverse.length;
        if (normal.length>0 && normal[0][0]==rzp.lastMove()[0]) {
            this.moves--;
        }
        if (inverse.length>0 && inverse[0][0]==rzp.firstMove()[0]) {
            this.moves--;
        }

        const cube = new Cube();
        for (let m of reverse(inverse)) {
            cube.move(m);
        }
        for (let m of reverse(rzp.inverse)) {
            cube.move(m);
        }
        for (let m of reverse(rzp.eo.inverse)) {
            cube.move(m);
        }
        for (let m of scramble) {
            cube.move(m);
        }
        for (let m of rzp.eo.normal) {
            cube.move(m);
        }
        for (let m of rzp.normal) {
            cube.move(m);
        }
        for (let m of normal) {
            cube.move(m);
        }

        this.HTRm = `${cube.htrBadEdge(this.axis)}e${cube.htrBadCorner(this.axis)}c`;
        [this.hyperParity, this.htrSubset] = cube.hyperParity(this.axis);
    }

    toString() {
        let s = moveString(this);
        s += `${s==""?"":" "}// DR (${this.axis}, HTR-${this.HTRm}, ${this.hyperParity}, ${this.htrSubset})`;
        const n = this.normal.length+this.inverse.length;
        s += ` (${n}${this.moves-n!=0?this.moves-n:""}/${this.moves+this.eo.moves})`;
        return s;
    }

    firstMove() {
        if (this.inverse.length>0) {
            return this.inverse[this.inverse.length-1];
        } else {
            return this.rzp.firstMove();
        }
    }

    lastMove() {
        if (this.normal.length>0) {
            return this.normal[this.normal.length-1];
        } else {
            return this.rzp.lastMove();
        }
    }

    normalLength() {
        return this.normal.length+this.rzp.normalLength();
    }

    inverseLength() {
        return this.inverse.length+this.rzp.inverseLength();
    }
};

const drTableMax = 5;
const drTable = new Map();
{
    const cube = new Cube();

    drTable.set(Cube.drKeyFromString(cube.extractDR("F/B", "U/D")), 0);
    let P = [cube.extractDR("F/B", "U/D")];

    for (let d=1; d<=drTableMax; d++) {
        const P2 = [];

        for (let dr of P) {
            cube.unextractDR(dr);

            for (let m of [
                "F2",
                "B2",
                "R", "R2", "R'",
                "L", "L2", "L'",
                "U", "U2", "U'",
                "D", "D2", "D'",
            ]) {
                cube.move(m);

                const dr2 = cube.extractDR("F/B", "U/D");
                const k2 = Cube.drKeyFromString(dr2);
                if (!drTable.has(k2)) {
                    drTable.set(k2, d);
                    P2.push(dr2);
                }

                cube.undo();
            }
        }

        P = P2;
    }

    console.log("DR table constructed:", drTable.size);
}

function getTriggerSpec(rzpDRm) {
    if (rzpDRm == "0e0c") return { n: 0 };
    if (rzpDRm == "4e4c") return { n: 1 };
    if (rzpDRm == "2e4c") return { n: 3, sameAxis: true,  middleHalf: true  };
    if (rzpDRm == "2e3c") return { n: 3, sameAxis: true,  middleHalf: false };
    if (rzpDRm == "6e4c") return { n: 3, sameAxis: false, middleHalf: true  };
    if (rzpDRm == "8e7c") return { n: 3, sameAxis: false, middleHalf: false };
    if (rzpDRm == "8e8c") return { n: 2, sameAxis: false };
    // n==4系: 中間2手の種類 (dr-qt / dr-ht / eo-ht) の組み合わせで区別する
    if (rzpDRm == "4e7c") return { n: 4, sameAxis: true,  middleKinds: ["dr-qt", "dr-ht"] };
    if (rzpDRm == "6e3c") return { n: 4, sameAxis: false, middleKinds: ["dr-qt", "dr-ht"] };
    if (rzpDRm == "4e5c") return { n: 4, sameAxis: true,  middleKinds: ["dr-qt", "eo-ht"] };
    if (rzpDRm == "4e6c") return { n: 4, sameAxis: true,  middleKinds: ["dr-qt", "dr-qt"] };
    return null;
}

function checkTriggerWindow(win, spec, isValidTrig, isLastAxisQT, classifyMiddleMove) {
    const n = spec.n;
    if (n == 0) return true;
    if (win.length != n) return false;
    if (n == 1) {
        return isValidTrig(win[0]);
    }
    if (n == 2) {
        return isValidTrig(win[0]) && isValidTrig(win[1]) && win[0][0] != win[1][0];
    }
    if (n == 3) {
        const T1 = win[0], M = win[1], T2 = win[2];
        if (!isValidTrig(T1) || !isValidTrig(T2) || isLastAxisQT(M)) return false;
        if (spec.middleHalf ? M[M.length-1] != "2" : M[M.length-1] == "2") return false;
        return spec.sameAxis ? T1[0] == T2[0] : T1[0] != T2[0];
    }
    // n == 4 (例: R U D2 R / R U F2 R / R U D R)
    // T1, T2 は lastAxis のクォーターターン。中間の2手は面違いで、
    // spec.middleKinds で指定された種類（dr軸/eo軸 × クォーターターン/ハーフターン）の組み合わせに限る（順不同）。
    const T1 = win[0], M1 = win[1], M2 = win[2], T2 = win[3];
    if (!isValidTrig(T1) || !isValidTrig(T2)) return false;
    if (isLastAxisQT(M1) || isLastAxisQT(M2)) return false;
    if (M1[0] == M2[0]) return false;
    const c1 = classifyMiddleMove(M1);
    const c2 = classifyMiddleMove(M2);
    if (!c1 || !c2) return false;
    const got = [c1, c2].sort();
    const need = spec.middleKinds.slice().sort();
    if (got[0] != need[0] || got[1] != need[1]) return false;
    return spec.sameAxis ? T1[0] == T2[0] : T1[0] != T2[0];
}

function searchDR(scramble, rzps, maxDepth, niss, maxNum, maxFinishDepth, restrictTriggerForm = false, drCases = null, moveFilter = null) {
    const scrambleTable = Cube.makeTable(scramble);
    const inverseTable = Cube.makeTable(reverse(scramble));

    const rzpDepth = [];
    for (let d=0; d<=maxDepth; d++) {
        rzpDepth[d] = [];
    }
    for (let rzp of rzps) {
        rzpDepth[rzp.moves+rzp.eo.moves].push(rzp);
    }

    const moveCands = {
        "F/B": [
            "F2",
            "B2",
            "R", "R2", "R'",
            "L", "L2", "L'",
            "U", "U2", "U'",
            "D", "D2", "D'",
        ],
        "R/L": [
            "F", "F2", "F'",
            "B", "B2", "B'",
            "R2",
            "L2",
            "U", "U2", "U'",
            "D", "D2", "D'",
        ],
        "U/D": [
            "F", "F2", "F'",
            "B", "B2", "B'",
            "R", "R2", "R'",
            "L", "L2", "L'",
            "U2",
            "D2",
        ],
    };

    const cube = new Cube();

    let num = 0;
    const normal = [];
    const inverse = [];

    function f2(depth, maxDepthN, rev, rzp) {
        if (num>=maxNum) {
            return;
        }

        if (depth==maxDepthN) {
            if (num>=maxNum) {
                return;
            }

            const first = inverse.length==0 ||
                inverse.length==1 && inverse[0][0]==rzp.firstMove()[0] ?
                "" : inverse[0];
            const last = normal.length==0 ||
                normal.length==1 && normal[0][0]==rzp.lastMove()[0] ?
                "" : normal[normal.length-1];

            const cands = {
                "U/D": 0,
                "F/B": 0,
                "R/L": 0,
            };
            delete cands[rzp.eo.axis];
            delete cands[rzp.axis];
            let lastAxis;
            for (let c in cands) {
                lastAxis = c;
            }
            let triggerOk;
            if (restrictTriggerForm) {
                const spec = getTriggerSpec(rzp.DRm);
                if (!spec) {
                    triggerOk = false;
                } else {
                    // isLastAxisQT: lastAxis の全クォーターターン (F, F', B, B' など)
                    // pre-window と n=3 の中間手 M に使用
                    const isLastAxisQT = m =>
                        (m[0] == lastAxis[0] || m[0] == lastAxis[2]) && m[m.length-1] != "2";
                    // classifyMiddleMove: n=4 の中間手 M1, M2 を "dr-qt" / "dr-ht" / "eo-qt" / "eo-ht" に分類。
                    // lastAxis の手（isLastAxisQTで既に除外されるQT以外にハーフターンも含む）は null（対象外）。
                    const classifyMiddleMove = m => {
                        const half = m[m.length-1] == "2";
                        if (m[0] == rzp.axis[0] || m[0] == rzp.axis[2]) return half ? "dr-ht" : "dr-qt";
                        if (m[0] == rzp.eo.axis[0] || m[0] == rzp.eo.axis[2]) return half ? "eo-ht" : "eo-qt";
                        return null;
                    };
                    if (inverse.length == 0) {
                        // f2.normal → dr.normal (rev=false) or dr.inverse (rev=true)
                        // T1, T2 は向き(primeの有無)を問わず、lastAxis のクォーターターンなら許可する。
                        const isValidTrig = isLastAxisQT;
                        const n = spec.n;
                        const preWindow = n > 0 ? normal.slice(0, -n) : normal.slice();
                        triggerOk = !preWindow.some(isLastAxisQT) &&
                            checkTriggerWindow(n > 0 ? normal.slice(-n) : [], spec, isValidTrig, isLastAxisQT, classifyMiddleMove);
                    } else if (normal.length == 0) {
                        // f1.inverse → dr.inverse (rev=false) or dr.normal (rev=true)
                        // T1, T2 は向き(primeの有無)を問わず、lastAxis のクォーターターンなら許可する。
                        const isValidTrig = isLastAxisQT;
                        const n = spec.n;
                        const win = inverse.slice(0, n);
                        const preWindow = inverse.slice(n);
                        triggerOk = !preWindow.some(isLastAxisQT) &&
                            checkTriggerWindow(win, spec, isValidTrig, isLastAxisQT, classifyMiddleMove);
                    } else {
                        triggerOk = false;
                    }
                }
            } else {
                triggerOk = (first=="" || first==lastAxis[0]+"'" || first==lastAxis[2]+"'") &&
                            (last=="" || last==lastAxis[0] || last==lastAxis[2]);
            }
            if (triggerOk &&
                cube.drBadEdge(rzp.axis)==0 && cube.drBadCorner(rzp.axis)==0) {
                const dr = !rev ?
                    new DR(scramble, rzp, normal, reverse(inverse)) :
                    new DR(scramble, rzp, reverse(inverse), normal);
                if (drCases && !drCases.includes(dr.htrSubset)) {
                    return;
                }
                const finish = searchFinish(scramble, dr, maxFinishDepth);
                if (finish) {
                    finish.stages = analyzeFinish(scramble, dr, finish.normal);
                    const fn = finish.normal;
                    finish.stages.cancelFirst = fn.length>0 && fn[0][0]==dr.lastMove()[0];
                    finish.stages.cancelLast = fn.length>0 && fn[fn.length-1][0]==dr.firstMove()[0];
                }
                // HTR / LS / finish までの手数のフィルター(通らない DR は表示も数えもしない)
                if (passMoveFilter(finish, dr, moveFilter)) {
                    post({
                        type: "dr",
                        dr: dr,
                    });
                    num++;
                    if (finish) {
                        post({
                            type: "finish",
                            finish: finish,
                        });
                        if (deepList) deepList.push(finish);
                    } else {
                        post({
                            type: "finish_fail",
                            finish: `> ${maxFinishDepth}`,
                            dr: dr,
                        });
                    }
                }
            }
        }

        let h = drTableMax+1;
        const drh = drTable.get(cube.extractDRKey(rzp.eo.axis, rzp.axis));
        if (drh!==undefined) {
            h = Math.min(h, drh);
        }
        if (depth+h>maxDepthN) {
            return;
        }

        for (let m of moveCands[rzp.eo.axis]) {
            if (normal.length>0) {
                const last = normal[normal.length-1];
                if (m[0]==last[0] ||
                    m[0]=="F" && last[0]=="B" ||
                    m[0]=="R" && last[0]=="L" ||
                    m[0]=="U" && last[0]=="D") {
                    continue;
                }
            }
            if (normal.length==0 && m[0]==rzp.lastMove()[0]) {
                continue;
            }

            cube.move(m);
            normal.push(m);

            f2(depth+1, maxDepthN, rev, rzp);

            cube.undo();
            normal.pop();
        }
    }

    function f1(depth, maxDepthN, maxDepthI, rev, rzp) {
        if (num>=maxNum) {
            return;
        }

        if (depth==maxDepthI) {
            // 最後の1手がRZPまでの最後の1手と同じ面のものは弾く。
            // TODO: F -> B などと順番を固定していることと合わせて、漏れがあるはず。
            if (inverse.length>0 && rzp.firstMove()[0]) {
                return;
            }

            for (let revI=0; revI<2; revI++) {
                if (revI==1 && rzp.inverseLength()==0) {
                    continue;
                }
                for (let revN=0; revN<2; revN++) {
                    if (revN==1 && rzp.normalLength()==0) {
                        continue;
                    }

                    if (!rev) {
                        if (revI==1) {
                            const m = rzp.firstMove()[0]+"2";
                            cube.move(m);
                            inverse.push(m);
                        }
                        for (let m of reverse(rzp.inverse)) {
                            cube.move(m);
                        }
                        for (let m of reverse(rzp.eo.inverse)) {
                            cube.move(m);
                        }
                        cube.moveTable(scrambleTable);
                        for (let m of rzp.eo.normal) {
                            cube.move(m);
                        }
                        for (let m of rzp.normal) {
                            cube.move(m);
                        }
                        if (revN==1) {
                            const m = rzp.lastMove()[0]+"2";
                            cube.move(m);
                            normal.push(m);
                        }
                    } else {
                        if (revN==1) {
                            const m = rzp.lastMove()[0]+"2";
                            cube.move(m);
                            inverse.push(m);
                        }
                        for (let m of reverse(rzp.normal)) {
                            cube.move(m);
                        }
                        for (let m of reverse(rzp.eo.normal)) {
                            cube.move(m);
                        }
                        cube.moveTable(inverseTable);
                        for (let m of rzp.eo.inverse) {
                            cube.move(m);
                        }
                        for (let m of rzp.inverse) {
                            cube.move(m);
                        }
                        if (revI==1) {
                            const m = rzp.firstMove()[0]+"2";
                            cube.move(m);
                            normal.push(m);
                        }
                    }

                    f2(0, maxDepthN, rev, rzp);

                    if (!rev) {
                        if (revN==1) {
                            cube.undo();
                            normal.pop();
                        }
                        for (let m of rzp.normal) {
                            cube.undo();
                        }
                        for (let m of rzp.eo.normal) {
                            cube.undo();
                        }
                        cube.moveTable(inverseTable);
                        for (let m of rzp.eo.inverse) {
                            cube.undo();
                        }
                        for (let m of rzp.inverse) {
                            cube.undo();
                        }
                        if (revI==1) {
                            cube.undo();
                            inverse.pop();
                        }
                    } else {
                        if (revI==1) {
                            cube.undo();
                            normal.pop();
                        }
                        for (let m of rzp.inverse) {
                            cube.undo();
                        }
                        for (let m of rzp.eo.inverse) {
                            cube.undo();
                        }
                        cube.moveTable(scrambleTable);
                        for (let m of reverse(rzp.eo.normal)) {
                            cube.undo();
                        }
                        for (let m of reverse(rzp.normal)) {
                            cube.undo();
                        }
                        if (revN==1) {
                            cube.undo();
                            inverse.pop();
                        }
                    }
                }
            }
            return;
        }

        for (let m of moveCands[rzp.axis]) {
            if (inverse.length>0) {
                const last = inverse[inverse.length-1];
                if (m[0]==last[0] ||
                    m[0]=="F" && last[0]=="B" ||
                    m[0]=="R" && last[0]=="L" ||
                    m[0]=="U" && last[0]=="D") {
                    continue;
                }
            }

            cube.move(m);
            inverse.push(m);

            f1(depth+1, maxDepthN, maxDepthI, rev, rzp);

            cube.undo();
            inverse.pop();
        }
    }

    for (let depth=0; depth<=maxDepth; depth++) {
        if (num>=maxNum) {
            break;
        }
        post({
            type: "dr_depth",
            depth: depth,
        });
        for (let d=0; d<=depth; d++) {
            for (let rzp of rzpDepth[d]) {
                const rzpDepth = rzp.moves+rzp.eo.moves;
                for (let depthI=0; depthI<=depth-rzpDepth; depthI++) {
                    const depthN = depth-rzpDepth-depthI;
                    if (niss=="never" && depthI>0 ||
                        niss=="before" && depthN>0 && depthI>0) {
                        continue;
                    }

                    if (depthN>=depthI) {
                        f1(0, depthN, depthI, false, rzp);
                    } else {
                        f1(0, depthI, depthN, true, rzp);
                    }
                }
            }
        }
    }
}

class Finish {
    static id = 0;

    constructor(dr, normal) {
        this.id = ""+Finish.id;
        Finish.id++;

        this.dr = dr;
        this.normal = [...normal];
        this.inverse = [];

        this.moves = normal.length;
        if (normal.length>0) {
            if (normal[0][0]==dr.lastMove()[0]) {
                this.moves--;
            }
            if (normal[normal.length-1][0]==dr.firstMove()[0]) {
                this.moves--;
            }
        }
    }

    toString() {
        let s = movesString(this);
        s += `${s==""?"":" "}// finish (DR move optimal)`;
        s += ` (${n}${this.moves-n!=0?this.moves-n:""}/${this.moves+this.dr.moves+this.dr.eo.moves})`;
        return s;
    }
}

// finish探索用の表。状態はすべて数値で扱う(文字列キーや Cube2 オブジェクトを作らない)。
const FIN_MOVES = ["F2", "B2", "R2", "L2", "U", "U2", "U'", "D", "D2", "D'"];
const FIN_CT = FIN_MOVES.map(m => Int32Array.from(Cube2.cornerTable[m]));
const FIN_E1T = FIN_MOVES.map(m => Int32Array.from(Cube2.edge1Table[m]));
const FIN_E2T = FIN_MOVES.map(m => Int32Array.from(Cube2.edge2Table[m]));
const FIN_EPARITY = [
    0, 1, 1, 0, 0, 1,
    1, 0, 0, 1, 1, 0,
    0, 1, 1, 0, 0, 1,
    1, 0, 0, 1, 1, 0,
];
const finKey = (c, e1, e2) => (c*40320+e1)*24+e2;

// 完成状態から finishTableMax 手以内の状態の正確な距離。
const finishTableMax = 6;
const finishTable = new Map();
{
    finishTable.set(0, 0);
    let P = [[0, 0, 0]];
    for (let d=1; d<=finishTableMax; d++) {
        const P2 = [];
        for (let [c, e1, e2] of P) {
            for (let mi=0; mi<FIN_MOVES.length; mi++) {
                const c2 = FIN_CT[mi][c], e12 = FIN_E1T[mi][e1], e22 = FIN_E2T[mi][e2];
                const k = finKey(c2, e12, e22);
                if (!finishTable.has(k)) {
                    finishTable.set(k, d);
                    P2.push([c2, e12, e22]);
                }
            }
        }
        P = P2;
    }
    console.log("Finish table constructed:", finishTable.size);
}
// finishTable を型付き配列のハッシュにしたもの(数値の Map は遅い)。キー = (c*24+e2, e1)
const FIN_HASH_BITS = 19, FIN_HASH_MASK = (1<<FIN_HASH_BITS)-1;
const finHashK1 = new Int32Array(1<<FIN_HASH_BITS).fill(-1);
const finHashK2 = new Int32Array(1<<FIN_HASH_BITS);
const finHashV = new Int8Array(1<<FIN_HASH_BITS);
const finHashSlot = (k1, k2) => (Math.imul(k1, 0x9E3779B1) ^ Math.imul(k2, 0x85EBCA77))>>>(32-FIN_HASH_BITS);
for (const [k, v] of finishTable) {
    const e2 = k%24, r = (k-e2)/24, e1 = r%40320, c = (r-e1)/40320;
    const k1 = c*24+e2, k2 = e1;
    let i = finHashSlot(k1, k2);
    while (finHashK1[i]>=0) i = (i+1)&FIN_HASH_MASK;
    finHashK1[i] = k1; finHashK2[i] = k2; finHashV[i] = v;
}
// 正確な距離(finishTableMax 以内)。なければ -1
function finTableGet(c, e1, e2) {
    const k1 = c*24+e2;
    let i = finHashSlot(k1, e1);
    while (true) {
        const x = finHashK1[i];
        if (x<0) return -1;
        if (x==k1 && finHashK2[i]==e1) return finHashV[i];
        i = (i+1)&FIN_HASH_MASK;
    }
}

// BFSで距離表を作る。index = encode(状態)、next(状態, mi) で遷移。255 = 未到達。
function buildDistTable(size, start, next) {
    const T = new Uint8Array(size).fill(255);
    T[start] = 0;
    let P = [start];
    for (let d=1; P.length>0; d++) {
        const P2 = [];
        for (let x of P) {
            for (let mi=0; mi<FIN_MOVES.length; mi++) {
                const y = next(x, mi);
                if (T[y]==255) {
                    T[y] = d;
                    P2.push(y);
                }
            }
        }
        P = P2;
    }
    return T;
}

// コーナー + E層パリティの距離(従来と同じ表)。index = C<<1 | parity。
const finishCornerTable = buildDistTable(80640, 0, (x, mi) => {
    const c = FIN_CT[mi][x>>1];
    const e2 = FIN_E2T[mi][x&1];
    return c<<1|FIN_EPARITY[e2];
});
console.log("Finish corner table constructed");

// エッジ(U/D層8個 × E層4個)の距離。枝刈りを強くするために追加。index = E1*24 + E2。
const finishEdgeTable = buildDistTable(40320*24, 0, (x, mi) => {
    const e1 = FIN_E1T[mi][(x/24)|0];
    const e2 = FIN_E2T[mi][x%24];
    return e1*24+e2;
});
console.log("Finish edge table constructed");

// コーナー + E層エッジ4個の並び の距離(コーナー+パリティの表より強い)。index = C*24 + E2。
const finishCornerE2Table = buildDistTable(40320*24, 0, (x, mi) => {
    const c = FIN_CT[mi][(x/24)|0];
    const e2 = FIN_E2T[mi][x%24];
    return c*24+e2;
});
// 手の順番の制限: 同じ面は続けない、向かい合う面は決まった順だけ
const FIN_FACE = FIN_MOVES.map(m => "UDFBRL".indexOf(m[0]));
const FIN_ALLOW = new Uint8Array(11*FIN_MOVES.length);   // [前の手(10 = なし)][次の手]
for (let a=0; a<=FIN_MOVES.length; a++) {
    for (let b=0; b<FIN_MOVES.length; b++) {
        let ok = true;
        if (a<FIN_MOVES.length) {
            const fa = FIN_MOVES[a][0], fb = FIN_MOVES[b][0];
            if (fb==fa || fb=="F" && fa=="B" || fb=="R" && fa=="L" || fb=="U" && fa=="D") ok = false;
        }
        FIN_ALLOW[a*FIN_MOVES.length+b] = ok ? 1 : 0;
    }
}

// ===== DR後の解析(HTR / LS / finish) =====
// DR軸をU/Dに向けた座標(Cube2と同じ番号)で考える。
//  コーナー: 0=UBL 1=UBR 2=UFL 3=UFR 4=DFL 5=DFR 6=DBL 7=DBR
//  U/D層エッジ: 0=UB 1=UL 2=UR 3=UF 4=DF 5=DL 6=DR 7=DB (E層エッジは関係しない)
const PD_HT = {
    U2: {c: [[2, 1], [3, 0]], e: [[3, 0], [1, 2]]},
    D2: {c: [[4, 7], [5, 6]], e: [[4, 7], [5, 6]]},
    R2: {c: [[3, 7], [1, 5]], e: [[2, 6]]},
    L2: {c: [[2, 6], [0, 4]], e: [[1, 5]]},
    F2: {c: [[2, 5], [3, 4]], e: [[3, 4]]},
    B2: {c: [[0, 7], [1, 6]], e: [[0, 7]]},
};
// ぺんすけ法の1x3群。RL軸 = R-L方向に並ぶ4本(M層エッジ)、FB軸 = F-B方向に並ぶ4本(S層エッジ)。
// RL軸の群は R2/L2 でのみ、FB軸の群は F2/B2 でのみ変化する。[コーナー, エッジ, コーナー]
const PD_FAM = {
    RL: {strips: [[2, 3, 3], [0, 0, 1], [4, 4, 5], [6, 7, 7]], cost: ["R2", "L2"]},
    FB: {strips: [[2, 1, 0], [3, 2, 1], [4, 5, 6], [5, 6, 7]], cost: ["F2", "B2"]},
};
for (const f of Object.values(PD_FAM)) {
    f.cs = [];
    f.es = [];
    f.strips.forEach(([a, m, b], i) => { f.cs[a] = i; f.cs[b] = i; f.es[m] = i; });
}
function pdSwap(a, pairs) {
    const b = a.slice();
    for (const [x, y] of pairs) {
        b[x] = a[y];
        b[y] = a[x];
    }
    return b;
}
// バー・ペア・ヘッドライトの数から名前の前半(4B / 2P / HL / 0P など)を決める。
function pdFeatureName(c, e, f) {
    let bars = 0, pairs = 0, hl = 0;
    for (const [a, m, b] of f.strips) {
        const s = f.es[e[m]];
        const pa = f.cs[c[a]]==s, pb = f.cs[c[b]]==s;
        if (pa && pb) {
            bars++;
        } else {
            pairs += pa+pb;
            if (!pa && !pb && f.cs[c[a]]==f.cs[c[b]]) {
                hl++;
            }
        }
    }
    if (bars>0) return bars+"B";
    if (pairs>0) return pairs+"P";
    if (hl==4) return "HL";
    return "0P";
}
// キー = Cube2のコーナー番号*40320 + U/D層エッジ番号。値 = {rl, fb, fr}
let postDRTable = null;
let pdLSKeys = null;
function ensurePostDRTables() {
    if (postDRTable) {
        return;
    }
    const id = [0, 1, 2, 3, 4, 5, 6, 7];
    const keyOf = s => perm2index8(s.c)*40320+perm2index8(s.e);
    const apply = (s, m) => ({c: pdSwap(s.c, PD_HT[m].c), e: pdSwap(s.e, PD_HT[m].e)});
    // HTR(半回転だけ)で届く状態をすべて列挙
    const states = new Map();
    const start = {c: id, e: id};
    states.set(keyOf(start), start);
    let q = [start];
    while (q.length>0) {
        const next = [];
        for (const s of q) {
            for (const m in PD_HT) {
                const t = apply(s, m);
                const k = keyOf(t);
                if (!states.has(k)) {
                    states.set(k, t);
                    next.push(t);
                }
            }
        }
        q = next;
    }
    // costMoves を1手、それ以外を0手と数えたときの、目標(isGoal)までの最小手数
    function dist01(isGoal, costMoves) {
        const dist = new Map();
        let frontier = [];
        for (const [k, s] of states) {
            if (isGoal(s, k)) {
                dist.set(k, 0);
                frontier.push(s);
            }
        }
        let d = 0;
        while (frontier.length>0) {
            const level = [...frontier];
            const stack = [...frontier];
            while (stack.length>0) {
                const s = stack.pop();
                for (const m in PD_HT) {
                    if (costMoves.includes(m)) continue;
                    const t = apply(s, m);
                    const k = keyOf(t);
                    if (!dist.has(k)) {
                        dist.set(k, d);
                        stack.push(t);
                        level.push(t);
                    }
                }
            }
            const next = [];
            for (const s of level) {
                for (const m of costMoves) {
                    const t = apply(s, m);
                    const k = keyOf(t);
                    if (!dist.has(k)) {
                        dist.set(k, d+1);
                        next.push(t);
                    }
                }
            }
            frontier = next;
            d++;
        }
        return dist;
    }
    const allBars = f => s => pdFeatureName(s.c, s.e, f)=="4B";
    const rlDist = dist01(allBars(PD_FAM.RL), PD_FAM.RL.cost);
    const fbDist = dist01(allBars(PD_FAM.FB), PD_FAM.FB.cost);
    // FR(DR軸): <R2, L2, F2, B2> で揃う状態(E層エッジは無視)まで、U2/D2 が何回必要か
    const solvedKey = keyOf(start);
    const frOrbit = dist01((s, k) => k==solvedKey, ["R2", "L2", "F2", "B2"]);
    const frGoal = new Set([...frOrbit.entries()].filter(([k, d]) => d==0).map(([k]) => k));
    const frDist = dist01((s, k) => frGoal.has(k), ["U2", "D2"]);

    postDRTable = new Map();
    for (const [k, s] of states) {
        postDRTable.set(k, {
            rl: pdFeatureName(s.c, s.e, PD_FAM.RL)+rlDist.get(k),
            fb: pdFeatureName(s.c, s.e, PD_FAM.FB)+fbDist.get(k),
            fr: frDist.get(k),
        });
    }
    // LS: E層以外が揃っている(センターE2ズレ = U2 D2 の状態も含む)
    pdLSKeys = new Set([solvedKey, keyOf(apply(apply(start, "U2"), "D2"))]);
}

function fixAxisMove(axis, m) {
    const T = {
        "U/D": {"F": "F", "B": "B", "R": "R", "L": "L", "U": "U", "D": "D"},
        "F/B": {"F": "U", "B": "D", "R": "R", "L": "L", "U": "B", "D": "F"},
        "R/L": {"F": "F", "B": "B", "R": "U", "L": "D", "U": "L", "D": "R"},
    };
    return T[axis][m[0]]+m.substr(1);
}

function perm8Parity(index) {
    const P = index2perm8(index);
    let p = 0;
    for (let i=0; i<8; i++) {
        for (let j=0; j<i; j++) {
            if (P[j]>P[i]) {
                p ^= 1;
            }
        }
    }
    return p;
}

// ===== HTR → LS → スライスインサート =====
// LS: half turn だけで、DR軸の中層(E層など)のエッジ以外を揃える(U/D層のずれ = センターのずれは可)。
let LS_DIST = null;
function lsDistTable() {
    if (LS_DIST) return LS_DIST;
    ensurePostDRTables();
    const half = ["F2", "B2", "R2", "L2", "U2", "D2"].map(m => FIN_MOVES.indexOf(m));
    const iU = FIN_MOVES.indexOf("U"), iD = FIN_MOVES.indexOf("D'");
    const dist = new Map();
    let q = [];
    let c = 0, e = 0;
    for (let k=0; k<4; k++) {
        const key = c*40320+e;
        if (!dist.has(key)) { dist.set(key, 0); q.push(key); }
        c = FIN_CT[iD][FIN_CT[iU][c]];
        e = FIN_E1T[iD][FIN_E1T[iU][e]];
    }
    for (let d=0; q.length>0; d++) {
        const nq = [];
        for (const key of q) {
            const c0 = Math.floor(key/40320), e0 = key%40320;
            for (const mi of half) {
                const nk = FIN_CT[mi][c0]*40320+FIN_E1T[mi][e0];
                if (!dist.has(nk)) { dist.set(nk, d+1); nq.push(nk); }
            }
        }
        q = nq;
    }
    LS_DIST = {dist, half};
    return LS_DIST;
}

// スライス(E, M, S)を「面の回転 + 持ち替え」に直す表と、持ち替えを後ろへ送るときの面の付け替え
let INS_TABLES = null;
function insTables() {
    if (INS_TABLES) return INS_TABLES;
    const T = Cube.moveTable;
    const eq = (a, b) => a.every((v, i) => v==b[i]);
    const faces = ["U", "D", "F", "B", "R", "L"];
    const sfx = ["", "'", "2"];
    const rots = [];
    for (const r of ["x", "y", "z"]) for (const k of sfx) rots.push(r+k);
    const pairOf = {E: ["U", "D"], M: ["R", "L"], S: ["F", "B"]};
    const sliceAs = {};
    for (const X of ["E", "M", "S"]) {
        for (const k of sfx) {
            const sm = X+k;
            let found = null;
            for (const a of sfx) for (const b of sfx) for (const r of rots) {
                if (found) continue;
                const f1 = pairOf[X][0]+a, f2 = pairOf[X][1]+b;
                if (eq(Cube.composite([T[f1], T[f2], T[r]]), T[sm])) found = {moves: [f1, f2], rot: r};
            }
            sliceAs[sm] = found;
        }
    }
    // 持ち替え r の後ろの面 m を、r の前に出したときの面: r m = m' r
    const relabel = {};
    for (const r of rots) {
        relabel[r] = {};
        for (const f of faces) {
            for (const g of faces) {
                if (eq(Cube.composite([T[r], T[f]]), Cube.composite([T[g], T[r]]))) relabel[r][f] = g;
            }
        }
    }
    INS_TABLES = {sliceAs, relabel};
    return INS_TABLES;
}

// 打ち消し(同じ面の連続、向かい合う面をはさんだ同じ面)を整理
function simplifyMoves(moves) {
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

function lsAndInsertion(scramble, dr, mode, htrMoves, cH, eH) {
    const L = lsDistTable();
    let key = cH*40320+eH;
    if (!L.dist.has(key)) return null;
    // LS(最短の half turn)
    const lsFixed = [];
    while (L.dist.get(key)>0) {
        const d = L.dist.get(key);
        const c0 = Math.floor(key/40320), e0 = key%40320;
        let moved = false;
        for (const mi of L.half) {
            const nk = FIN_CT[mi][c0]*40320+FIN_E1T[mi][e0];
            if (L.dist.get(nk)==d-1) { lsFixed.push(FIN_MOVES[mi]); key = nk; moved = true; break; }
        }
        if (!moved) return null;
    }
    const axis = dr.axis;
    const lsMoves = lsFixed.map(m => XD_UNFIX[axis][m[0]]+m.substr(1));
    const eo = dr.rzp.eo, rzp = dr.rzp;
    const N = [...eo.normal, ...rzp.normal, ...dr.normal, ...(mode=="normal" ? htrMoves : []), ...lsMoves];
    const I = [...eo.inverse, ...rzp.inverse, ...dr.inverse, ...(mode=="inverse" ? htrMoves : [])];
    const skeleton = [...N, ...reverse(I)];

    // スライスインサート(最大2か所)
    const T = Cube.moveTable;
    const n = skeleton.length;
    const apply = (C, t) => t.map(k => C[k]);
    const solved = C => {
        for (let f=0; f<6; f++) for (let k=1; k<9; k++) if (C[f*9+k]!=C[f*9]) return false;
        return true;
    };
    const start = new Cube();
    for (const m of scramble) start.move(m);
    const P = [start.C.slice()];
    for (const m of skeleton) P.push(apply(P[P.length-1], T[m]));
    const ident = [...Array(54).keys()];
    const S = new Array(n+1);
    S[n] = ident;
    for (let i=n-1; i>=0; i--) S[i] = Cube.composite([T[skeleton[i]], S[i+1]]);
    const X = {"U/D": "E", "F/B": "S", "R/L": "M"}[axis];
    const sm = [X, X+"'", X+"2"];
    const cands = [];
    if (solved(P[n])) cands.push([]);
    for (let i=0; i<=n; i++) {
        for (const a of sm) {
            const Q0 = apply(P[i], T[a]);
            if (solved(apply(Q0, S[i]))) cands.push([{pos: i, move: a}]);
            let Q = Q0;
            for (let j=i; j<=n; j++) {
                if (j>i || true) {
                    for (const b of sm) {
                        if (j==i) continue;
                        if (solved(apply(apply(Q, T[b]), S[j]))) cands.push([{pos: i, move: a}, {pos: j, move: b}]);
                    }
                }
                if (j<n) Q = apply(Q, T[skeleton[j]]);
            }
        }
    }
    if (cands.length==0) {
        return {lsMoves, skeleton, insert: null, solution: null};
    }
    // 面の回転に直して打ち消しを整理し、最も短いものを選ぶ
    const IT = insTables();
    const expand = ins => {
        let list = skeleton.map(m => ({m}));
        // 後ろのインサートから順に、持ち替えを末尾へ送る
        const sorted = [...ins].sort((a, b) => b.pos-a.pos);
        for (const x of sorted) {
            const sa = IT.sliceAs[x.move];
            const rel = IT.relabel[sa.rot];
            const after = list.slice(x.pos).map(o => ({m: rel[o.m[0]]+o.m.substr(1)}));
            list = [...list.slice(0, x.pos), ...sa.moves.map(m => ({m})), ...after];
        }
        return simplifyMoves(list.map(o => o.m));
    };
    let best = null;
    for (const ins of cands) {
        const sol = expand(ins);
        if (!best || sol.length<best.solution.length) best = {insert: ins, solution: sol};
    }
    return {lsMoves, skeleton, insert: markInsertions(best.insert), solution: best.solution};
}

// 同じスライスには同じ記号(*, %, #)を付ける
function markInsertions(ins) {
    const marks = ["*", "%", "#", "&"];
    const used = [];
    return ins.slice().sort((a, b) => a.pos-b.pos).map(x => {
        if (!used.includes(x.move)) used.push(x.move);
        return {pos: x.pos, move: x.move, mark: marks[used.indexOf(x.move)]};
    });
}

// スケルトンにスライスを入れ、面の回転に直して打ち消しを整理した解
function expandInsertions(skeleton, ins) {
    const IT = insTables();
    let list = skeleton.slice();
    for (const x of [...ins].sort((a, b) => b.pos-a.pos)) {
        const sa = IT.sliceAs[x.move];
        const rel = IT.relabel[sa.rot];
        const after = list.slice(x.pos).map(m => rel[m[0]]+m.substr(1));
        list = [...list.slice(0, x.pos), ...sa.moves, ...after];
    }
    return simplifyMoves(list);
}

function isSolvedBy(scramble, moves) {
    const c = new Cube();
    for (const m of scramble) c.move(m);
    for (const m of moves) c.move(m);
    for (let f=0; f<6; f++) for (let k=1; k<9; k++) if (c.C[f*9+k]!=c.C[f*9]) return false;
    return true;
}

// 最適な finish の LS 部分にある「向かい合う面の四分の一回転の組」(U D' など)を
// スライス + 持ち替えに直して、スケルトンとインサートを作る(解は最適な finish と同じ手順になる)。
function lsFromFinish(scramble, dr, finishNormal, slicePair, lsIdx, convertHTR = false, keep = null) {
    const T = Cube.moveTable;
    const IT = insTables();
    const eq = (a, b) => a.every((v, i) => v==b[i]);
    const eo = dr.rzp.eo, rzp = dr.rzp;
    const X = {"U/D": "E", "F/B": "S", "R/L": "M"}[dr.axis];
    const rots = [];
    for (const r of ["x", "y", "z"]) for (const k of ["", "'", "2"]) rots.push(r+k);
    const lsSet = new Set(lsIdx);
    let map = {U: "U", D: "D", F: "F", B: "B", R: "R", L: "L"};
    const rl = m => map[m[0]]+m.substr(1);
    const skeleton = [...eo.normal, ...rzp.normal, ...dr.normal];
    const insert = [], lsMoves = [], htrSk = [];
    const n = finishNormal.length;
    // 同じ段(LS どうし、または HTR どうし)の組だけをインサートに直す。HTR の組は convertHTR のときだけ。
    const sameGroup = i => lsSet.has(i) ? lsSet.has(i+1) : (convertHTR && i+1<n && !lsSet.has(i+1) && !(keep && keep.has(i)));
    for (let i=0; i<n; i++) {
        if (sameGroup(i) && slicePair[i] && slicePair[i+1]) {
            const a = rl(finishNormal[i]), b = rl(finishNormal[i+1]);
            const target = Cube.composite([T[a], T[b]]);
            let found = null;
            for (const sm of [X, X+"'", X+"2"]) for (const r of rots) for (const h of [null, a[0]+"2", b[0]+"2"]) {
                if (found) continue;
                const seq = [T[sm], T[r]];
                if (h) seq.push(T[h]);
                if (eq(Cube.composite(seq), target)) found = {sm, r, h};
            }
            if (!found) return null;
            insert.push({pos: skeleton.length, move: found.sm});
            // 持ち替え r を後ろへ送る: r h = h' r
            if (found.h) {
                const h2 = IT.relabel[found.r][found.h[0]]+"2";
                skeleton.push(h2);
                (lsSet.has(i) ? lsMoves : htrSk).push(h2);
            }
            const next = {};
            for (const f of Object.keys(map)) next[f] = IT.relabel[found.r][map[f]];
            map = next;
            i++;
            continue;
        }
        const m = rl(finishNormal[i]);
        skeleton.push(m);
        if (lsSet.has(i)) lsMoves.push(m);
        else htrSk.push(m);
    }
    for (const m of reverse([...eo.inverse, ...rzp.inverse, ...dr.inverse])) skeleton.push(rl(m));
    const solution = expandInsertions(skeleton, insert);
    if (!isSolvedBy(scramble, solution)) return null;
    return {lsMoves, htrSk, skeleton, insert: markInsertions(insert), solution};
}

// finish を「HTR」と「LS→finish」に分け、HTR subset の変化と、HTR完成時の FR・ぺんすけ法のケースを求める。
//  ・DR軸の向かい合う2面を続けて四分の一回転する組(例: R' L')はスライスインサートとみなし、HTRの手には数えない。
//  ・HTR は「最初の qt」〜「最後の qt」。その前と後の half turn の数を比べ、多いほうを LS→finish にする。
//      後ろが多い(同数含む): HTR = 先頭〜最後の qt (normal)、LS→finish = その後 (normal)
//      前が多い           : HTR = 最初の qt〜最後 を inverse で、LS→finish = 最初の qt より前 (normal)
// ===== HTR breaking =====
//  HTR の盤面から、18種類の手(quarter turn も)で、いまの HTR 後の手順より短く解けるかを調べる。
//  そろった状態から4手以内の盤面の表と、HTR の盤面から4手以内を突き合わせる(合計8手まで)。
let HTR_BREAKING = false;
let BRK = null;
function brkHash(C) {
    let h1 = 0x811c9dc5|0, h2 = 0x9747b28c|0;
    for (let i=0; i<54; i++) {
        const v = C[i];
        h1 = Math.imul(h1^v, 16777619);
        h2 = Math.imul(h2^(v+7*i), 0x5bd1e995);
        h2 ^= h2>>>13;
    }
    return (h1>>>0)*2097152 + ((h2>>>0)&2097151);
}
function brkInit() {
    if (BRK) return BRK;
    const MOVES = [];
    for (const f of "UDFBRL") for (const k of ["", "2", "'"]) MOVES.push(f+k);
    const TT = MOVES.map(m => Int8Array.from(Cube.moveTable[m]));
    const FACE = MOVES.map(m => "UDFBRL".indexOf(m[0]));
    const INV = MOVES.map(m => MOVES.indexOf(m[0]+(m.length==1 ? "'" : m[1]=="'" ? "" : "2")));
    const COLOR = {U: 0, D: 1, F: 2, B: 3, R: 4, L: 5};
    // 同じ面を続けない、向かい合う面は U→D, F→B, R→L の順だけ
    const OK = [];
    for (let p=-1; p<18; p++) {
        OK.push(MOVES.map((_, mi) => {
            if (p<0) return true;
            const a = FACE[p], b = FACE[mi];
            return !(a==b || ((a>>1)==(b>>1) && b<a));
        }));
    }
    const solved = Int8Array.from(new Cube().C.map(x => COLOR[x]));
    // そろった状態から4手以内の盤面(最短の手順)
    const states = [solved], seqs = [[]], lasts = [-1];
    const table = new Map([[brkHash(solved), 0]]);
    let from = 0;
    for (let d=1; d<=4; d++) {
        const to = states.length;
        for (let k=from; k<to; k++) {
            const C = states[k], ok = OK[lasts[k]+1];
            for (let mi=0; mi<18; mi++) {
                if (!ok[mi]) continue;
                const t = TT[mi], o = new Int8Array(54);
                for (let i=0; i<54; i++) o[i] = C[t[i]];
                const h = brkHash(o);
                if (table.has(h)) continue;
                table.set(h, states.length);
                states.push(o);
                seqs.push([...seqs[k], mi]);
                lasts.push(mi);
            }
        }
        from = to;
    }
    BRK = {MOVES, TT, FACE, INV, COLOR, OK, states, seqs, table};
    return BRK;
}
// HTR の盤面 C(Cube の色)を、maxLen 手以内で解く最短の手順(なければ null)
function brkSolve(Cc, maxLen) {
    const B = brkInit();
    const bufs = [];
    for (let d=0; d<=4; d++) bufs.push(new Int8Array(54));
    for (let i=0; i<54; i++) bufs[0][i] = B.COLOR[Cc[i]];
    const dfsMax = Math.max(0, maxLen-4);
    let best = null, bestLen = maxLen+1;
    const path = [];
    const dfs = (depth, last) => {
        const C = bufs[depth];
        const idx = B.table.get(brkHash(C));
        if (idx!==undefined) {
            const seq = B.seqs[idx];
            if (depth+seq.length<bestLen) {
                const S = B.states[idx];
                let same = true;
                for (let i=0; i<54; i++) if (S[i]!=C[i]) { same = false; break; }
                if (same) {
                    // C = そろった状態に seq を当てたもの → seq の逆でそろう
                    bestLen = depth+seq.length;
                    best = [...path, ...seq.slice().reverse().map(mi => B.INV[mi])];
                }
            }
        }
        if (depth>=dfsMax || depth+1>=bestLen) return;
        const ok = B.OK[last+1], O = bufs[depth+1];
        for (let mi=0; mi<18; mi++) {
            if (!ok[mi]) continue;
            const t = B.TT[mi];
            for (let i=0; i<54; i++) O[i] = C[t[i]];
            path.push(mi);
            dfs(depth+1, mi);
            path.pop();
        }
    };
    dfs(0, -1);
    return best ? best.map(mi => B.MOVES[mi]) : null;
}
// HTR breaking のルート探し:
//  DR から DR の手で HTR を作り(HTR に初めて入ったところで止める)、その HTR を18種類の手で解く。
//  合計がいまの解より短くなるものを探す。HTR の後の手は quarter turn で HTR を崩すものになる。
let HTRB = null;
function htrbInit() {
    if (HTRB) return HTRB;
    const NM = FIN_MOVES.length;
    const half = FIN_MOVES.map((m, i) => i).filter(i => FIN_MOVES[i].length==2 && FIN_MOVES[i][1]=="2");
    const key = (c, e1, e2) => (c*40320+e1)*24+e2;
    // half turn だけで揃う状態(HTR)
    const set = new Set([key(0, 0, 0)]);
    const cs = new Uint8Array(40320), e1s = new Uint8Array(40320), e2s = new Uint8Array(24);
    let q = [[0, 0, 0]];
    cs[0] = e1s[0] = e2s[0] = 1;
    while (q.length) {
        const nq = [];
        for (const [c, e1, e2] of q) {
            for (const mi of half) {
                const c2 = FIN_CT[mi][c], a2 = FIN_E1T[mi][e1], b2 = FIN_E2T[mi][e2];
                const k = key(c2, a2, b2);
                if (set.has(k)) continue;
                set.add(k);
                cs[c2] = e1s[a2] = e2s[b2] = 1;
                nq.push([c2, a2, b2]);
            }
        }
        q = nq;
    }
    // コーナー / U・D 層の辺 / E 層の辺 それぞれの、HTR までの最短(下限に使う)
    const dist = (n, T, seed) => {
        const d = new Int8Array(n).fill(-1);
        let fr = [];
        for (let i=0; i<n; i++) if (seed[i]) { d[i] = 0; fr.push(i); }
        for (let k=1; fr.length; k++) {
            const nf = [];
            for (const x of fr) for (let mi=0; mi<NM; mi++) {
                const y = T[mi][x];
                if (d[y]<0) { d[y] = k; nf.push(y); }
            }
            fr = nf;
        }
        return d;
    };
    // (コーナー, E 層), (U・D 層の辺, E 層) の組での HTR までの最短(より強い下限)
    const dist2 = (T) => {
        const d = new Int8Array(40320*24).fill(-1);
        let fr = [];
        for (const k of set) {
            const x = Math.floor(k/24/40320), e1 = Math.floor(k/24)%40320, e2 = k%24;
            const i = (T==FIN_CT ? x : e1)*24+e2;
            if (d[i]<0) { d[i] = 0; fr.push(i); }
        }
        for (let k=1; fr.length; k++) {
            const nf = [];
            for (const i of fr) {
                const x = (i/24)|0, e2 = i%24;
                for (let mi=0; mi<NM; mi++) {
                    const j = T[mi][x]*24+FIN_E2T[mi][e2];
                    if (d[j]<0) { d[j] = k; nf.push(j); }
                }
            }
            fr = nf;
        }
        return d;
    };
    HTRB = {set, key, cs, e1s, e2s, cd: dist(40320, FIN_CT, cs), ad: dist(40320, FIN_E1T, e1s), bd: dist(24, FIN_E2T, e2s), cbd: dist2(FIN_CT), abd: dist2(FIN_E1T)};
    return HTRB;
}
const BRK_CACHE = new Map();
function htrBreaking(scramble, dr, finishNormal, cur) {
    const H = htrbInit();
    const rzp = dr.rzp, eo = rzp.eo;
    const N = [...eo.normal, ...rzp.normal, ...dr.normal];
    const I = [...eo.inverse, ...rzp.inverse, ...dr.inverse];
    const fx = m => fixAxisMove(dr.axis, m);
    const UNFIX = {
        "U/D": {"F": "F", "B": "B", "R": "R", "L": "L", "U": "U", "D": "D"},
        "F/B": {"F": "D", "B": "U", "R": "R", "L": "L", "U": "F", "D": "B"},
        "R/L": {"F": "F", "B": "B", "R": "D", "L": "U", "U": "R", "D": "L"},
    }[dr.axis];
    const ufx = m => UNFIX[m[0]]+m.slice(1);
    // DR の盤面(U/D 軸に向けたもの): I の逆 → scramble → N
    const cube = new Cube();
    for (const m of reverse(I)) cube.move(fx(m));
    for (const m of scramble) cube.move(fx(m));
    for (const m of N) cube.move(fx(m));
    const c2 = new Cube2(cube);
    const T = finishNormal.length;            // いまの finish の手数。これより短い HTR + breaking を探す
    const WMIN = 5;                           // HTR を崩して戻して短くなるのは5手以上(例: R L U2 L R')
    const Lmax = T-WMIN;
    if (Lmax<0) return null;
    const firstBan = N.length>0 ? fx(N[N.length-1])[0] : "";
    const NM = FIN_MOVES.length, path = [];
    let best = null;
    const tryHTR = p => {
        const maxW = Math.min(7, T-p.length);     // 継ぎ目の打ち消しで短くなる分があるので、同じ手数まで調べる
        if (maxW<WMIN) return;
        const cc = new Cube();
        cc.C = cube.C.slice();
        for (const mi of p) cc.move(FIN_MOVES[mi]);
        const B = brkInit();
        // 同じ盤面は前の結果を使う(見つかった手順か、何手まで調べてなかったか)
        const k = brkHash(Int8Array.from(cc.C.map(x => B.COLOR[x])));
        const hit = BRK_CACHE.get(k);
        let w;
        if (hit && (hit.w ? hit.w.length<=maxW || hit.max>=maxW : hit.max>=maxW)) {
            w = hit.w && hit.w.length<=maxW ? hit.w : null;
        } else {
            w = brkSolve(cc.C, maxW);
            if (BRK_CACHE.size>50000) BRK_CACHE.clear();
            BRK_CACHE.set(k, {w, max: maxW});
        }
        // HTR を崩す手(U/D 軸以外の quarter turn)を含むものだけ
        if (!w || !w.some(m => m.length==1 || m[1]=="'" ? !"UD".includes(m[0]) : false)) return;
        const htr = p.map(mi => ufx(FIN_MOVES[mi])), wm = w.map(ufx);
        const sol = simplifyMoves([...N, ...htr, ...wm, ...reverse(I)]);
        if (sol.length>=cur || (best && sol.length>=best.solution.length)) return;
        if (!isSolvedBy(scramble, sol)) return;
        best = {htrMoves: htr, moves: wm, solution: sol};
    };
    // 最短の HTR の手数 hOpt を先に求め、hOpt+1 手までの HTR だけを調べる(長い HTR は数が多く、breaking でも短くなりにくい)
    let L = 0, found = false, onlyFind = true;
    const f = (c, a, b, depth, prev) => {
        if (depth>0 && H.cs[c] && H.e1s[a] && H.e2s[b] && H.set.has(H.key(c, a, b))) {
            if (onlyFind) found = true;
            else tryHTR(path.slice());
            return;
        }
        if (depth>=L || (onlyFind && found)) return;
        const h = Math.max(H.cbd[c*24+b], H.abd[a*24+b]);
        if (h<0 || depth+h>L) return;
        const base = prev*NM;
        for (let mi=0; mi<NM; mi++) {
            if (!FIN_ALLOW[base+mi]) continue;
            if (depth==0 && FIN_MOVES[mi][0]==firstBan) continue;
            path.push(mi);
            f(FIN_CT[mi][c], FIN_E1T[mi][a], FIN_E2T[mi][b], depth+1, mi);
            path.pop();
        }
    };
    // DR の時点ですでに HTR なら、そのまま breaking だけ
    if (H.set.has(H.key(c2.C, c2.E1, c2.E2))) {
        tryHTR([]);
        return best;
    }
    for (L=1; L<=Lmax && !found; L++) f(c2.C, c2.E1, c2.E2, 0, NM);
    if (!found) return null;
    L = Math.min(Lmax, L);
    onlyFind = false;
    f(c2.C, c2.E1, c2.E2, 0, NM);
    return best;
}

// ===== インサート探索(Double Slice)=====
//  DR から HTR を作り、そのあと half turn だけでコーナーをそろえて、残りが「1つのスライス(LS)」か
//  「2つのスライス(Double Slice)」のエッジだけになったスケルトンに、解全体のどこかへスライスを最大4つ入れて解く。
//  インサートは EO / RZP / DR の手の途中にも入るので、DR の手だけの最短解より短くなることがある。
let DEEP = null;
function deepInit() {
    if (DEEP) return DEEP;
    const T = Cube.moveTable;
    // エッジと中央の面だけの番号(30個)
    const ids = [];
    for (let i=0; i<54; i++) if (i%9==4 || (i%9)%2==1) ids.push(i);
    const pos = new Int32Array(54).fill(-1);
    ids.forEach((v, i) => { pos[v] = i; });
    const small = t => Uint8Array.from(ids.map(v => pos[t[v]]));
    const P = {};
    for (const f of "UDFBRL") for (const k of ["", "2", "'"]) P[f+k] = small(T[f+k]);
    const SL = {};
    for (const f of "EMS") for (const k of ["", "2", "'"]) SL[f+k] = small(T[f+k]);
    // DR 軸(U/D)を保つ持ち替え: y^k, x2 y^k。コーナーの番号と面の並び
    const cornerIdx = ms => { let c = 0; for (const m of ms) c = FIN_CT[FIN_MOVES.indexOf(m)][c]; return c; };
    const goals = new Map();
    for (const flip of [false, true]) for (let k=0; k<4; k++) {
        const seq = [];
        if (flip) seq.push("R2", "L2");
        for (let i=0; i<k; i++) seq.push("U", "D'");
        const rot = [];
        if (flip) rot.push("x2");
        for (let i=0; i<k; i++) rot.push("y");
        let t = [...Array(54).keys()];
        for (const r of rot) t = Cube.composite([t, T[r]]);
        goals.set(cornerIdx(seq), {rot: small(t), k, flip});
    }
    // コーナーがそろうまでの最短。HTR を作ってから使うので、half turn で届く向き(y2, x2)だけをそろった形とする
    const cd = new Int8Array(40320).fill(-1);
    let fr = [...goals].filter(([, g]) => g.k%2==0).map(([c]) => c);
    for (const c of fr) cd[c] = 0;
    for (let d=1; fr.length; d++) {
        const nf = [];
        for (const c of fr) for (let mi=0; mi<FIN_MOVES.length; mi++) {
            const y = FIN_CT[mi][c];
            if (cd[y]<0) { cd[y] = d; nf.push(y); }
        }
        fr = nf;
    }
    // 各スライスのエッジ(面の番号)。スライスで動き、向かい合う2面の回転でもその場に残らないエッジ
    const cls = {};
    for (const X of ["E", "M", "S"]) {
        const a = [];
        for (let i=0; i<30; i++) if (ids[i]%9!=4 && SL[X][i]!=i) a.push(i);
        cls[X] = a;
    }
    DEEP = {T, ids, pos, P, SL, goals, cd, cls, H1: new Int32Array(30).map((_, i) => Math.imul(i+1, 0x9E3779B1)|1)};
    return DEEP;
}
const dComp = (a, b, o) => { for (let i=0; i<30; i++) o[i] = a[b[i]]; return o; };
const dInv = a => { const o = new Uint8Array(30); for (let i=0; i<30; i++) o[a[i]] = i; return o; };
function dHash(a) {
    let h = 0x811c9dc5|0;
    for (let i=0; i<30; i++) h = Math.imul(h^a[i], 16777619);
    h ^= h>>>15;
    return h|0;
}
const D_HB = 15, D_HM = (1<<D_HB)-1;
const dHead = new Int32Array(1<<D_HB), dNext = new Int32Array(1<<16), dKey = new Int32Array(1<<16);
const dPA = new Int16Array(1<<16), dPB = new Int16Array(1<<16);

// スケルトン W(面の回転の列)に、軸 axes のスライスを最大4つ入れて、limit 手以内で解く最短を探す
function deepInsertInto(D, scramble, Sinv, W, goal, axes, limit) {
    const n = W.length;
    // A[i] = W の最初の i 手
    const A = [Uint8Array.from({length: 30}, (_, i) => i)];
    for (const m of W) A.push(dComp(A[A.length-1], D.P[m], new Uint8Array(30)));
    const slack = limit-n;
    if (slack<-2) return null;
    // 1つのインサート: 解全体の先頭に直したもの g = A x A^-1
    const singles = [], seen = new Map();
    for (let i=0; i<=n; i++) {
        const Ai = dInv(A[i]);
        for (const X of axes) for (const k of ["", "2", "'"]) {
            const g = dComp(dComp(A[i], D.SL[X+k], new Uint8Array(30)), Ai, new Uint8Array(30));
            const h = dHash(g);
            if (seen.get(h)===i-1 || seen.get(h)===i) { seen.set(h, i); continue; }   // 平行な手をはさんだだけの同じもの
            seen.set(h, i);
            singles.push({i, x: X+k, X, g});
        }
    }
    const len = ins => expandInsertions(W, ins).length;
    const keep = [];
    for (const s of singles) {
        s.cost = len([{pos: s.i, move: s.x}])-n;
        if (s.cost<=slack+2) keep.push(s);
    }
    const m = keep.length;
    // 目標: g1 g2 g3 g4 = Q = S^-1 rot W^-1
    const Q = dComp(dComp(Sinv, goal.rot, new Uint8Array(30)), dInv(A[n]), new Uint8Array(30));
    let best = null, bestLen = limit+1;
    const tryIns = list => {
        const ins = list.map(s => ({pos: s.i, move: s.x}));
        const sol = expandInsertions(W, ins);
        if (sol.length<bestLen) {
            if (!isSolvedBy(scramble, sol)) return;
            bestLen = sol.length;
            best = {insert: ins, solution: sol};
        }
    };
    const same = (a, b) => { for (let i=0; i<30; i++) if (a[i]!=b[i]) return false; return true; };
    // 左側: 0〜2個
    dHead.fill(-1);
    let cnt = 0;
    const add = (h, a, b) => {
        if (cnt>=65535) return;
        dKey[cnt] = h; dPA[cnt] = a; dPB[cnt] = b;
        dNext[cnt] = dHead[h&D_HM]; dHead[h&D_HM] = cnt++;
    };
    const buf = new Uint8Array(30), buf2 = new Uint8Array(30), buf3 = new Uint8Array(30);
    add(dHash(A[0]), -1, -1);
    for (let a=0; a<m; a++) {
        add(dHash(keep[a].g), a, -1);
        for (let b=a+1; b<m; b++) {
            const x = keep[a], y = keep[b];
            if (x.i==y.i && x.X==y.X) continue;
            if (x.cost+y.cost>slack+2) continue;
            add(dHash(dComp(x.g, y.g, buf)), a, b);
        }
    }
    const inv = keep.map(s => dInv(s.g));
    const look = (q, c, d) => {
        const h = dHash(q);
        const cc = (c>=0 ? keep[c].cost : 0)+(d>=0 ? keep[d].cost : 0);
        for (let e=dHead[h&D_HM]; e>=0; e=dNext[e]) {
            if (dKey[e]!=h) continue;
            const a = dPA[e], b = dPB[e];
            // 4つより少ないときは左側だけで数える(同じものを2度数えない)
            if (c>=0 && b<0) continue;
            const last = b;
            if (c>=0 && (last>c)) continue;
            const cost = cc+(a>=0 ? keep[a].cost : 0)+(b>=0 ? keep[b].cost : 0);
            if (n+cost>bestLen) continue;                 // 隣り合うインサートで1手ぶん縮む余裕を見る
            const g = a<0 ? A[0] : b<0 ? keep[a].g : dComp(keep[a].g, keep[b].g, buf3);
            if (!same(g, q)) continue;
            tryIns([a, b, c, d].filter(v => v>=0).map(v => keep[v]));
        }
    };
    look(Q, -1, -1);
    for (let d=0; d<m; d++) {
        dComp(Q, inv[d], buf);
        look(buf, d, -1);
        for (let c=0; c<d; c++) {
            const x = keep[c], y = keep[d];
            if (x.i==y.i && x.X==y.X) continue;
            if (x.cost+y.cost>slack+2) continue;
            look(dComp(buf, inv[c], buf2), c, d);
        }
    }
    return best;
}

// 1つの DR について、cur 手より短い解をインサートで探す。必ず HTR を作ってから LS / Double Slice に進む
function deepSearch(scramble, dr, cur, deadline) {
    const D = deepInit(), H = htrbInit();
    const rzp = dr.rzp, eo = rzp.eo, axis = dr.axis;
    const N = [...eo.normal, ...rzp.normal, ...dr.normal];
    const I = [...eo.inverse, ...rzp.inverse, ...dr.inverse];
    const Irev = reverse(I);
    const fx = m => fixAxisMove(axis, m);
    const ufx = m => XD_UNFIX[axis][m[0]]+m.slice(1);
    // DR 軸を U/D にそろえた向きで計算する
    const fScr = scramble.map(fx), fN = N.map(fx), fIrev = Irev.map(fx);
    const cube = new Cube();
    for (const m of fIrev) cube.move(m);
    for (const m of fScr) cube.move(m);
    for (const m of fN) cube.move(m);
    const c2 = new Cube2(cube);
    let Sp = Uint8Array.from({length: 30}, (_, i) => i);
    for (const m of fScr) Sp = dComp(Sp, D.P[m], new Uint8Array(30));
    const Sinv = dInv(Sp);
    const pre = simplifyMoves([...fN, ...fIrev]).length;
    let limit = cur-1, best = null, nodes = 0, tried = 0;
    const path = [];
    const c0 = D.cd[c2.C];
    const firstBan = N.length>0 ? fx(N[N.length-1])[0] : "";
    let cut = -1;                 // 初めて HTR になったときの手数(まだなら -1)
    const leaf = c => {
        const X = path.map(mi => FIN_MOVES[mi]);
        const W = simplifyMoves([...fN, ...X, ...fIrev]);
        if (W.length>limit+1) return;
        // 残りのエッジが、どのスライスにあるか(X の後の盤面を、コーナーの向きに合わせて見る)
        const goal = D.goals.get(c);
        let q = new Uint8Array(30);
        // X の後の盤面 = I^-1 S N X。そろった向き rot と比べる
        let st = Uint8Array.from(stP);
        for (const m of X) { dComp(st, D.P[m], q); const t = st; st = q; q = t; }
        const bad = [];
        for (const x of ["E", "M", "S"]) if (D.cls[x].some(i => st[i]!=goal.rot[i])) bad.push(x);
        if (bad.length>2) return;
        const axes = bad.slice();
        // センターのずれ(持ち替え)は、その軸のスライスを入れないと戻らない
        if (goal.k%2==1 && !axes.includes("E")) axes.push("E");
        if (axes.length==0 && (goal.k || goal.flip)) axes.push("E");
        if (axes.length>2) return;
        tried++;
        const r = deepInsertInto(D, fScr, Sinv, W, goal, axes, limit);
        if (r) {
            limit = r.solution.length-1;
            best = {X, W, cut, ins: r.insert, solution: r.solution, bad: bad.length ? bad : axes};
        }
    };
    let stP = Uint8Array.from({length: 30}, (_, i) => i);
    for (const m of [...fIrev, ...fScr, ...fN]) stP = dComp(stP, D.P[m], new Uint8Array(30));
    const NM = FIN_MOVES.length;
    let L = 0;
    const isHTR = (c, a, b) => H.cs[c] && H.e1s[a] && H.e2s[b] && H.set.has(H.key(c, a, b));
    const f = (c, a, b, depth, prev) => {
        if (nodes>DEEP_NODES) return;
        nodes++;
        // HTR になったら、そのあとは half turn だけ
        const enter = cut<0 && isHTR(c, a, b);
        if (enter) cut = depth;
        if (depth==L) {
            if (cut>=0 && D.cd[c]==0) leaf(c);
        } else if (depth+Math.max(D.cd[c], cut<0 ? Math.max(H.cbd[c*24+b], H.abd[a*24+b]) : 0)<=L) {
            const base = prev*NM;
            for (let mi=0; mi<NM; mi++) {
                if (!FIN_ALLOW[base+mi]) continue;
                if (cut>=0 && FIN_MOVES[mi][1]!="2") continue;
                if (depth==0 && FIN_MOVES[mi][0]==firstBan) continue;
                path.push(mi);
                f(FIN_CT[mi][c], FIN_E1T[mi][a], FIN_E2T[mi][b], depth+1, mi);
                path.pop();
            }
        }
        if (enter) cut = -1;
    };
    for (L=c0; pre+L<=limit+3 && nodes<=DEEP_NODES && Date.now()<deadline; L++) f(c2.C, c2.E1, c2.E2, 0, NM);
    if (!best) return null;
    // 元の向きに戻す(スライスは面に合わせて名前と向きが変わる)
    const X = best.X.map(ufx);
    const skeleton = best.W.map(ufx);
    const insert = markInsertions(best.ins.map(x => ({pos: x.pos, move: deepUnfixSlice(axis, x.move)})));
    const solution = expandInsertions(skeleton, insert);
    if (solution.length!=best.solution.length || !isSolvedBy(scramble, solution)) return null;
    const htrMoves = X.slice(0, best.cut), dsMoves = X.slice(best.cut);
    return {
        htrMoves, dsMoves, skeleton, insert, solution,
        slices: best.bad.map(x => deepUnfixSlice(axis, x)[0]).sort(),
        htrTotal: simplifyMoves([...N, ...htrMoves, ...Irev]).length,
        skTotal: skeleton.length,
    };
}
// ===== 等価な EO =====
//  同じ側だけが違う2つの EO(手順 A, B)について、そろった状態から A' B と回して
//   ・HTR(half turn だけで戻せる)になる → HTR 的に等価(DRM・ARM、スイッチ後の配置、同じ手で作った DR の subset が同じ)
//   ・ある軸の DR になる               → その軸の DR 的に等価(その軸の DRM と、スイッチ後のその軸の配置が同じ)
function eoEquivalence(eos) {
    const H = htrbInit();
    const inHTR = cube => {
        if (!htrAligned(cube.C)) return false;
        const c = new Cube2(cube);
        return H.set.has(H.key(c.C, c.E1, c.E2));
    };
    // U/D 軸の DR か(面の順は U L F R B D。E 層のエッジの向きも見る)
    const inDR = C => {
        for (const f of [0, 5]) for (let k=0; k<9; k++) { const v = C[f*9+k]; if (v!="U" && v!="D") return false; }
        for (const f of [2, 4]) for (const k of [3, 5]) { const v = C[f*9+k]; if (v!="F" && v!="B") return false; }
        return true;
    };
    const res = {};
    const get = id => res[id] || (res[id] = {htr: [], dr: {}});
    const groups = new Map();
    for (const e of eos) {
        for (const side of ["normal", "inverse"]) {
            const mine = side=="normal" ? e.normal : e.inverse, other = side=="normal" ? e.inverse : e.normal;
            if (mine.length==0) continue;
            const k = e.axis+"|"+side+"|"+other.join(" ");
            if (!groups.has(k)) groups.set(k, []);
            groups.get(k).push({id: e.id, m: mine});
        }
    }
    const test = (a, b, axis) => {
        const c = new Cube();
        for (const m of reverse(a)) c.move(axis ? fixAxisMove(axis, m) : m);
        for (const m of b) c.move(axis ? fixAxisMove(axis, m) : m);
        return c;
    };
    // 代表と比べて組にまとめる(等価は推移的)
    const cluster = (list, same, add) => {
        const cl = [];
        for (const e of list) {
            const g = cl.find(g => same(g[0].m, e.m));
            if (g) g.push(e); else cl.push([e]);
        }
        for (const g of cl) if (g.length>1) for (const e of g) add(e.id, g.filter(x => x.id!=e.id).map(x => x.id));
    };
    for (const [k, list] of groups) {
        if (list.length<2) continue;
        cluster(list, (a, b) => inHTR(test(a, b, null)), (id, o) => { const r = get(id); r.htr = [...new Set([...r.htr, ...o])]; });
        for (const axis of ["U/D", "F/B", "R/L"]) {
            if (k.startsWith(axis)) continue;
            cluster(list, (a, b) => inDR(test(a, b, axis).C), (id, o) => { const r = get(id); r.dr[axis] = [...new Set([...(r.dr[axis] || []), ...o])]; });
        }
    }
    return res;
}

let DEEP_NODES = 60000;
let deepList = null;
// 見つかった DR を、短い順に浅く → 残りの時間で上位を深く調べる。短くなったものは finish を差し替えて送り直す
function deepRun(scramble, finishes, budget, moveFilter) {
    const t0 = Date.now(), deadline = t0+budget;
    const items = finishes.filter(f => f.stages).map(f => ({f, t: routeMoveTotals(f, f.dr).fin}));
    let improved = 0, checked = 0;
    const seen = new Set();
    // [調べる量, 件数の上限, 最短から何手差までを見るか]
    for (const [nodes, max, gap] of [[5000, 150, 6], [60000, Infinity, 3], [5000, Infinity, 99]]) {
        items.sort((a, b) => a.t-b.t);
        const top = items.length ? items[0].t : 0;
        let i = 0;
        for (const it of items.slice()) {
            if (Date.now()>=deadline || i>=max || it.t>top+gap) break;
            i++;
            if (nodes==5000 && seen.has(it)) continue;
            DEEP_NODES = nodes;
            let r = null;
            try { r = deepSearch(scramble, it.f.dr, it.t, deadline); } catch (err) { r = null; }
            if (!seen.has(it)) { seen.add(it); checked++; }
            if (!r) continue;
            const old = it.f.stages.deep;
            it.f.stages.deep = r;
            if (!passMoveFilter(it.f, it.f.dr, moveFilter)) { it.f.stages.deep = old; continue; }
            it.t = r.solution.length;
            improved++;
            post({type: "finish", finish: it.f, update: true});
        }
    }
    return {improved, checked, total: items.length};
}
// U/D 軸に向けた座標のスライスを、元の軸での名前に直す
const DEEP_SLICE = {};
function deepUnfixSlice(axis, mv) {
    if (!DEEP_SLICE[axis]) {
        const T = Cube.moveTable, tbl = {};
        const eq = (a, b) => a.every((v, i) => v==b[i]);
        // 回転 r で、すべての面について「fix した手 = r の後の手」になるものを探す
        const rots = [[]];
        for (const r of ["x", "x2", "x'", "z", "z'", "y", "y2", "y'"]) rots.push([r]);
        for (const r of ["x", "x2", "x'", "z", "z'"]) for (const q of ["y", "y2", "y'"]) rots.push([r, q]);
        for (const r of rots) {
            const t = Cube.composite([[...Array(54).keys()], ...r.map(k => T[k])]);
            const ti = []; t.forEach((v, i) => { ti[v] = i; });
            const conj = m => Cube.composite([t, m, ti]);
            if (!["U", "D", "F", "B", "R", "L"].every(f => eq(conj(T[f]), T[XD_UNFIX[axis][f]]))) continue;
            for (const X of ["E", "M", "S"]) for (const k of ["", "2", "'"]) {
                const c = conj(T[X+k]);
                for (const Y of ["E", "M", "S"]) for (const j of ["", "2", "'"]) if (eq(c, T[Y+j])) tbl[X+k] = Y+j;
            }
            break;
        }
        DEEP_SLICE[axis] = tbl;
    }
    return DEEP_SLICE[axis][mv];
}

// 各面がその面の色と向かいの面の色だけ(中段が 90° ずれていない HTR)。面の順は U L F R B D。
const HTR_OPP = [5, 3, 4, 1, 2, 0];
function htrAligned(C) {
    for (let f=0; f<6; f++) {
        const a = C[f*9+4], b = C[HTR_OPP[f]*9+4];
        for (let k=0; k<9; k++) {
            const v = C[f*9+k];
            if (v!=a && v!=b) return false;
        }
    }
    return true;
}

function analyzeFinish(scramble, dr, finishNormal) {
    ensurePostDRTables();
    const axis = dr.axis;
    const rzp = dr.rzp, eo = rzp.eo;
    const seq = [
        ...reverse(dr.inverse), ...reverse(rzp.inverse), ...reverse(eo.inverse),
        ...scramble, ...eo.normal, ...rzp.normal, ...dr.normal,
    ].map(m => fixAxisMove(axis, m));
    const fixed = finishNormal.map(m => fixAxisMove(axis, m));
    const n = fixed.length;
    const isQT = m => m[1]!="2";

    // スライスインサートの組
    const slicePair = new Array(n).fill(false);
    for (let i=0; i+1<n; i++) {
        if (isQT(fixed[i]) && isQT(fixed[i+1]) && fixed[i][0]!=fixed[i+1][0] && !slicePair[i]) {
            slicePair[i] = slicePair[i+1] = true;
            i++;
        }
    }
    const realQT = [];
    for (let i=0; i<n; i++) {
        if (isQT(fixed[i]) && !slicePair[i]) {
            realQT.push(i);
        }
    }
    const halfCount = (from, to) => fixed.slice(from, to).filter(m => !isQT(m)).length;
    const pairFirst = new Array(n).fill(false);
    for (let i=0; i+1<n; i++) if (slicePair[i] && slicePair[i+1] && !pairFirst[i-1]) pairFirst[i] = true;

    let mode = "normal";
    let htrIdx = [], lsIdx = [];
    if (realQT.length==0) {
        lsIdx = [...Array(n).keys()];
    } else {
        const f = realQT[0], l = realQT[realQT.length-1];
        if (halfCount(l+1, n) >= halfCount(0, f)) {
            htrIdx = [...Array(l+1).keys()];
            lsIdx = [...Array(n-l-1).keys()].map(i => i+l+1);
        } else {
            mode = "inverse";
            htrIdx = [...Array(n-f).keys()].map(i => i+f);
            lsIdx = [...Array(f).keys()];
        }
    }

    // HTR 完成時は中段(U/D DR なら E 層)もエッジ・コーナーと同じ向き(各面がその軸の2色だけ)でなければならない。
    //  最後の qt のあとに残るスライスの組(U D' など)が中段を 90° ずらしている時は、そろう所まで HTR を延ばす。
    {
        const startCube = new Cube();
        for (const m of seq) startCube.move(m);
        const posAligned = k => {
            if (k>0 && pairFirst[k-1]) return false;     // 組の途中では切らない
            const c = new Cube();
            c.C = startCube.C.slice();
            for (let i=0; i<k; i++) c.move(fixed[i]);
            return htrAligned(c.C);
        };
        const range = (a, b) => [...Array(Math.max(0, b-a)).keys()].map(i => i+a);
        const extendNormal = () => {
            let e = realQT.length ? realQT[realQT.length-1]+1 : 0;
            while (e<n && !posAligned(e)) e++;
            mode = "normal";
            htrIdx = range(0, e);
            lsIdx = range(e, n);
        };
        if (mode=="normal") {
            extendNormal();
        } else {
            let f0 = realQT[0];
            while (f0>0 && !posAligned(f0)) f0--;
            if (posAligned(f0)) {
                htrIdx = range(f0, n);
                lsIdx = range(0, f0);
            } else {
                extendNormal();
            }
        }
    }

    // HTRの手(書く側の向き)。inverse は「元の手の逆を逆順」。
    const htrFixed = mode=="normal" ? htrIdx.map(i => fixed[i]) : reverse(htrIdx.map(i => fixed[i]));
    const htrMoves = mode=="normal" ? htrIdx.map(i => finishNormal[i]) : reverse(htrIdx.map(i => finishNormal[i]));
    const htrSlice = mode=="normal" ? htrIdx.map(i => slicePair[i]) : htrIdx.map(i => slicePair[i]).reverse();

    // HTR subset の変化: 最初と、qt(スライスインサートの組は1まとまり)のたびに記録。
    const cube = new Cube();
    if (mode=="normal") {
        for (const m of seq) cube.move(m);
    } else {
        for (const m of reverse(seq)) cube.move(m);
    }
    const htrSteps = [{move: null, subset: cube.hyperParity("U/D")[1]}];
    for (let k=0; k<htrFixed.length; k++) {
        cube.move(htrFixed[k]);
        if (!isQT(htrFixed[k])) {
            continue;
        }
        if (htrSlice[k]) {
            if (k+1<htrFixed.length && htrSlice[k+1]) {
                k++;
                cube.move(htrFixed[k]);
                const io = mode=="normal" ? htrIdx : htrIdx.slice().reverse();
                htrSteps.push({move: htrMoves[k-1]+" "+htrMoves[k], slice: true, fi: Math.min(io[k-1], io[k]), subset: cube.hyperParity("U/D")[1]});
            }
            continue;
        }
        htrSteps.push({move: htrMoves[k], subset: cube.hyperParity("U/D")[1]});
    }

    // HTR完成時の状態 = LS→finish の手で揃う状態 = (LS→finish の手)の逆を完成状態に施したもの。
    const lsFixed = lsIdx.map(i => fixed[i]);
    let c = 0, e1 = 0;
    for (const m of reverse(lsFixed)) {
        const mi = FIN_MOVES.indexOf(m);
        c = FIN_CT[mi][c];
        e1 = FIN_E1T[mi][e1];
    }
    const cHTR = c, eHTR = e1;
    // スライス(E)のずれは U D' の回転と同じなので、4通りの代表で調べる。
    const iU = FIN_MOVES.indexOf("U"), iD = FIN_MOVES.indexOf("D'");
    let best = null;
    for (let k=0; k<4; k++) {
        const info = postDRTable.get(c*40320+e1);
        if (info) {
            if (!best) {
                best = {k, info, fr: info.fr};
            }
            best.fr = Math.min(best.fr, info.fr);
        }
        c = FIN_CT[iD][FIN_CT[iU][c]];
        e1 = FIN_E1T[iD][FIN_E1T[iU][e1]];
    }

    // U/D に向けた座標での RL / FB を、元の向きの軸名に戻す(スライスが90°ずれている時は入れ替わる)。
    const unfix = {
        "U/D": {"F": "F", "R": "R"},
        "F/B": {"F": "D", "R": "R"},
        "R/L": {"F": "F", "R": "D"},
    }[axis];
    const axisName = f => ({"U": "UD", "D": "UD", "F": "FB", "B": "FB", "R": "RL", "L": "RL"})[f];
    let fam = [{axis: axisName(unfix["R"]), name: best ? best.info.rl : "?"}, {axis: axisName(unfix["F"]), name: best ? best.info.fb : "?"}];
    if (best && best.k%2==1) {
        fam = [{axis: fam[0].axis, name: best.info.fb}, {axis: fam[1].axis, name: best.info.rl}];
    }
    const slices = best ? +best.info.rl.slice(-1) + +best.info.fb.slice(-1) : null;

    // HTR → LS(half turn だけで E層以外を揃える)→ スケルトンにスライスをインサート
    //  候補1: HTR から最短の half turn で LS → スライスを2か所までインサート
    //  候補2: 最適な finish の LS 部分のスライスの組をインサートとして書き直したもの
    //  解の短い方(同じならインサートの少ない方、さらに同じなら候補1)を使う。
    let lsx = null;
    let htrOut = {moves: htrMoves, slice: htrSlice, idx: htrIdx};
    let stepsOut = htrSteps;
    try {
        const ok = x => x && x.insert && x.solution;
        // DR〜HTR にスライスの組(U D' など)があるときは、HTR の段から外し、最後のスケルトンにまとめてインサートする
        // HTR の組はスライスインサートとしてスケルトンへ。ただしスケルトンの HTR 完成時に中段が 90° ずれるなら、
        // 組のどれかを HTR の手(面の回転)のまま残す(全部外す → 1つ残す → 外さない の順に試す)。
        const htrPairs = htrIdx.filter(i => pairFirst[i] && htrIdx.includes(i+1));
        const sideStart = new Cube();
        for (const m of (mode=="normal" ? seq : reverse(seq))) sideStart.move(m);
        const skAligned = hm => {
            const c = new Cube();
            c.C = sideStart.C.slice();
            for (const m of hm) c.move(fixAxisMove(axis, m));
            return htrAligned(c.C);
        };
        const tries = htrPairs.length ? [new Set(), ...htrPairs.map(i => new Set([i]))] : [];
        for (const keep of tries) {
            const b2 = lsFromFinish(scramble, dr, finishNormal, slicePair, lsIdx, true, keep);
            if (!ok(b2)) continue;
            const hm = mode=="normal" ? b2.htrSk : reverse(b2.htrSk);
            if (!skAligned(hm)) continue;
            lsx = b2;
            htrOut = {moves: hm, slice: hm.map(() => false), idx: htrIdx};
            // HTR の段の手は書き直されている(スライスの組を外し、回転の分だけ名前が変わる)ので、途中の記録の手の名前も合わせる
            const qts = hm.filter(m => m[1]!="2");
            const kept = htrSteps.filter(x => !x.slice || keep.has(x.fi)).map(x => x.slice ? {...x, slice: false} : x);
            const need = kept.slice(1).reduce((a, x) => a+(x.move.includes(" ") ? 2 : 1), 0);
            if (need==qts.length) {
                let q = 0;
                stepsOut = kept.map((x, i) => {
                    if (i==0) return x;
                    const k = x.move.includes(" ") ? 2 : 1;
                    const mv = qts.slice(q, q+k).join(" ");
                    q += k;
                    return {...x, move: mv};
                });
            } else {
                stepsOut = kept;
            }
            throw "done";
        }
        // HTR の組を外せない時は、HTR の手(面の回転)として書く
        htrOut = {moves: htrMoves, slice: htrMoves.map(() => false), idx: htrIdx};
        stepsOut = htrSteps.map(x => x.slice ? {...x, slice: false} : x);
        const a = lsAndInsertion(scramble, dr, mode, htrMoves, cHTR, eHTR);
        const lsIdxOrdered = lsIdx;
        const b = lsFromFinish(scramble, dr, finishNormal, slicePair, lsIdxOrdered);
        if (ok(a) && ok(b)) {
            const ka = [a.solution.length, a.insert.length], kb = [b.solution.length, b.insert.length];
            lsx = (kb[0]<ka[0] || (kb[0]==ka[0] && kb[1]<ka[1])) ? b : a;
        } else {
            lsx = ok(a) ? a : (ok(b) ? b : a);
        }
    } catch (err) {
        if (err!=="done") lsx = null;
    }

    // HTR breaking: HTR の後を、half turn だけでなく quarter turn も使って(例: R L U2 L R')短く解く
    let breaking = null;
    if (HTR_BREAKING) {
        try {
            const cur = lsx && lsx.solution ? lsx.solution.length
                : simplifyMoves([...eo.normal, ...rzp.normal, ...dr.normal, ...finishNormal, ...reverse([...eo.inverse, ...rzp.inverse, ...dr.inverse])]).length;
            breaking = htrBreaking(scramble, dr, finishNormal, cur);
        } catch (err) {
            breaking = null;
        }
    }

    return {
        lsx,
        mode,
        breaking,
        htr: htrOut,
        ls: {moves: lsIdx.map(i => finishNormal[i]), slice: lsIdx.map(i => slicePair[i]), idx: lsIdx},
        htrSteps: stepsOut,
        fr: best ? best.fr : null,
        pensuke: {a: fam[0], b: fam[1], slices},
    };
}

// 表示と同じ数え方の手数: HTR 完成まで / LS(スケルトン)/ 解全体
function routeMoveTotals(finish, dr) {
    const rzp = dr.rzp, eo = rzp.eo;
    const pre = dr.moves+rzp.moves+eo.moves;
    const st = finish.stages;
    const x = st && st.lsx;
    const fin = st && st.deep ? st.deep.solution.length
        : st && st.breaking ? st.breaking.solution.length
        : x && x.insert && x.solution ? x.solution.length
        : simplifyMoves([...eo.normal, ...rzp.normal, ...dr.normal, ...finish.normal, ...reverse([...eo.inverse, ...rzp.inverse, ...dr.inverse])]).length;
    if (!st) return {htr: null, ls: null, fin};
    if (st.deep) return {htr: st.deep.htrTotal, ls: st.deep.skTotal, fin};
    if (st.breaking) {
        // HTR breaking: HTR まで(DR の手)→ そこから解く。LS の段はないので解全体と同じにする
        return {htr: pre+st.breaking.htrMoves.length, ls: fin, fin};
    }
    const n = finish.normal.length;
    let diff = 0;
    if (st.cancelFirst && st.htr.idx.includes(0)) diff--;
    if (st.cancelLast && st.htr.idx.includes(n-1)) diff--;
    const htr = pre+st.htr.moves.length+diff;
    let ls = fin;
    if (x && x.insert && !(st && st.breaking)) {
        const cuts = [...x.insert.map(i => i.pos), x.skeleton.length];
        let prev = 0;
        ls = 0;
        for (const c of cuts) {
            ls += simplifyMoves(x.skeleton.slice(prev, c)).length;
            prev = c;
        }
    }
    return {htr, ls, fin};
}
function moveFilterActive(f) {
    return !!f && (f.htr>0 || f.ls>0 || f.fin>0);
}
function passMoveFilter(finish, dr, f) {
    if (!moveFilterActive(f)) return true;
    if (!finish) return false;
    const t = routeMoveTotals(finish, dr);
    if (f.fin>0 && t.fin>f.fin) return false;
    if (f.ls>0 && t.ls!==null && t.ls>f.ls) return false;
    if (f.htr>0 && t.htr!==null && t.htr>f.htr) return false;
    return true;
}

function searchFinish(scramble, dr, maxDepth) {
    // 動きを axis 軸をU/Dに向けるように変更。
    function fixAxis(axis, m) {
        const T = {
            "U/D": {"F": "F", "B": "B", "R": "R", "L": "L", "U": "U", "D": "D"},
            "F/B": {"F": "U", "B": "D", "R": "R", "L": "L", "U": "B", "D": "F"},
            "R/L": {"F": "F", "B": "B", "R": "U", "L": "D", "U": "L", "D": "R"},
        }
        return T[axis][m[0]]+m.substr(1);
    }

    function unfixAxis(axis, m) {
        const T = {
            "U/D": {"F": "F", "B": "B", "R": "R", "L": "L", "U": "U", "D": "D"},
            "F/B": {"F": "D", "B": "U", "R": "R", "L": "L", "U": "F", "D": "B"},
            "R/L": {"F": "F", "B": "B", "R": "D", "L": "U", "U": "R", "D": "L"},
        }
        return T[axis][m[0]]+m.substr(1);
    }

    const normal = [];
    for (let m of dr.rzp.eo.normal) {
        normal.push(fixAxis(dr.axis, m));
    }
    for (let m of dr.rzp.normal) {
        normal.push(fixAxis(dr.axis, m));
    }
    for (let m of dr.normal) {
        normal.push(fixAxis(dr.axis, m));
    }

    const inverse = [];
    for (let m of dr.rzp.eo.inverse) {
        inverse.push(fixAxis(dr.axis, m));
    }
    for (let m of dr.rzp.inverse) {
        inverse.push(fixAxis(dr.axis, m));
    }
    for (let m of dr.inverse) {
        inverse.push(fixAxis(dr.axis, m));
    }

    // 最初の1手で回せない面(前のステップの最後と同じ面)。
    const firstBanFace = normal.length>0 ? normal[normal.length-1][0] : "";
    const NM = FIN_MOVES.length;
    const path = new Int8Array(32);
    const CT = FIN_CT, E1T = FIN_E1T, E2T = FIN_E2T, CTab = finishCornerTable, ETab = finishEdgeTable, CETab = finishCornerE2Table;

    // 数値だけで深さ優先。見つかったら手の番号の列を path に残して true
    function f(c, e1, e2, depth, maxDepth, prev) {
        const left = maxDepth-depth;
        if (left==0) {
            return c==0 && e1==0 && e2==0;
        }
        let h = CETab[c*24+e2];
        const h3 = ETab[e1*24+e2];
        if (h3>h) h = h3;
        if (h>left) return false;
        const h2 = CTab[c<<1|FIN_EPARITY[e2]];
        if (h2>left) return false;
        if (left<=finishTableMax) {
            // 残りが表の範囲なら、表にない状態(> finishTableMax 手)は届かない
            const d = finTableGet(c, e1, e2);
            if (d<0 || d>left) return false;
        }
        const base = prev*NM;
        for (let mi=0; mi<NM; mi++) {
            if (!FIN_ALLOW[base+mi]) continue;
            if (depth==0 && FIN_MOVES[mi][0]==firstBanFace) continue;
            path[depth] = mi;
            if (f(CT[mi][c], E1T[mi][e1], E2T[mi][e2], depth+1, maxDepth, mi)) return true;
        }
        return false;
    }
    const makeFinish = (st, depth) => {
        const out = [];
        if (st.first!="") out.push(st.first);
        for (let i=0; i<depth; i++) out.push(FIN_MOVES[path[i]]);
        if (st.last!="") out.push(st.last);
        return new Finish(dr, out.map(m => unfixAxis(dr.axis, m)));
    };

    // 開始状態は (depth, revN, revI) によらず first/last の付け方だけで決まるので、先に作っておく。
    const starts = new Map();
    for (let revN=0; revN<2; revN++) {
        if (revN==1 && normal.length==0) {
            continue;
        }
        const first = revN==1 ? normal[normal.length-1][0]+"2" : "";
        for (let revI=0; revI<2; revI++) {
            if (revI==1 && inverse.length==0) {
                continue;
            }
            const last = revI==1 ? inverse[inverse.length-1][0]+"2" : "";

            const cubeTemp = new Cube();
            if (last!="") {
                cubeTemp.move(last);
            }
            for (let m of reverse(inverse)) {
                cubeTemp.move(m);
            }
            for (let m of scramble) {
                cubeTemp.move(fixAxis(dr.axis, m));
            }
            for (let m of normal) {
                cubeTemp.move(m);
            }
            if (first!="") {
                cubeTemp.move(first);
            }
            starts.set(revN*2+revI, {first, last, cube: new Cube2(cubeTemp)});
        }
    }

    for (let depth=0; depth<=maxDepth; depth++) {
        for (let revN=0; revN<2; revN++) {
            for (let revI=0; revI<2; revI++) {
                const st = starts.get(revN*2+revI);
                if (!st) {
                    continue;
                }
                if (f(st.cube.C, st.cube.E1, st.cube.E2, 0, depth, NM)) {
                    return makeFinish(st, depth);
                }
            }
        }
    }
}

if (standalone) {
    // scramble = "R' U' F L2 B2 D2 L F2 U2 R D2 R B2 R B' D2 L' D' F2 L2 F' D F D' R' U' F"
    // https://x.com/albleuk/status/1890775236661973422
    // EO: (U) U2 L2 U
    // RZP: L
    // DR: (R2 D2 R2 B U2 F2 L)
    // finish: L2 R2 F2 D2 L2 F2 D2 R2 F L2 F R2 U2 L2

    // scramble = "R' U' F R2 D F2 D2 B2 D2 L2 U2 F U' L' B' U2 B D' B D F2 D' R' U' F"
    // https://x.com/albleuk/status/1892598079829795164
    // EOの最終手を逆回しにしたRZPは出ないべき。

    // scramble = "R' U' F R2 D F2 D U2 B2 D2 F' U B2 R F L2 B2 R U' B D F2 R' U' F";
    // console.log(scramble);
    // scramble = scramble.split(" ")
    // const eos = searchEO(scramble, 5, "always", 4);
    // const rzps = searchRZP(scramble, eos, 6, "before", 8);
    // searchDR(scramble, rzps, 14, "always", 16, 16);

    scramble = "R' U' F L2 B2 D2 L F2 U2 R D2 R B2 R B' D2 L' D' F2 L2 F' D F D' R' U' F".split(" ");
    eo = new EO(scramble, "U/D", ["U2", "L2", "U"], ["U"]);
    rzp = new RZP(scramble, eo, "F/B", ["L"], []);
    dr = new DR(scramble, rzp, [], ["R2", "D2", "R2", "B", "U2", "F2", "L"]);
    finish = searchFinish(
        scramble,
        dr,
        12,
    )
    console.log(finish);
}

// ===== DR-fe / wrong-axis DR / pseudo DR (EDH以外のルート) =====
//
// 流れ: sEO (Slice EO) → DR-Xs → DR(スライス修正) → (以降は通常と同じ finish)
//
//  sEO(e, c)  : 色 c (例: U/D色) を持たない4本のエッジ(= c軸のスライスエッジ)が、軸 e のEOで
//               すべて Good(sEO) またはすべて Bad(misoriented sEO)。他の8本は無視。
//               e ≠ c なら DR-fe、e = c なら wrong-axis (EO軸とDR軸が同じ)。
//  DR-Xs      : センターを無視すると、ある物理軸 P について DR になっている状態。
//               ・c色のコーナーステッカーがすべて P の面にある
//               ・c色を持たない4本のエッジが P の中層にある
//               ・c色エッジのうち c色ステッカーが P の面にないもの = fe (flipped edge)
//               X = DR にするために必要なスライス(R L' のような向かい合う面の組)の最小数
//                 P = c 軸: fe = 0 なら DR(0s)、それ以外は 2s (8fe は pseudo DR)
//                 P ≠ c 軸: fe = 4 なら 1s、それ以外は 2s
//  stage 2 は sEO を保つ手だけを使い、DR-Xs になった所で止める(EDHで EO を保つ手を使うのと同じ)。
//  stage 3 は全18手で、DR-Xs から本当の DR(c軸) までの最短手順を探す。

const XD_MOVES = ["U", "U2", "U'", "D", "D2", "D'", "F", "F2", "F'", "B", "B2", "B'", "R", "R2", "R'", "L", "L2", "L'"];
const XD_FACES = "UDFBRL";
const XD_AXIS_COLORS = {"U/D": "UD", "F/B": "FB", "R/L": "RL"};
const XD_AXES = ["U/D", "F/B", "R/L"];
const XD_FACE_AXIS = {U: "U/D", D: "U/D", F: "F/B", B: "F/B", R: "R/L", L: "R/L"};
// 各軸の中層にあるエッジ位置 (Cube.EDGE_STICKERS の番号)
//  0 UB, 1 UL, 2 UR, 3 UF, 4 BL, 5 FL, 6 FR, 7 BR, 8 DL, 9 DF, 10 DR, 11 DB
const XD_SLICE_POS = {"U/D": [4, 5, 6, 7], "F/B": [1, 2, 8, 10], "R/L": [0, 3, 9, 11]};

let XD = null;

function xdInit() {
    if (XD) {
        return XD;
    }
    const CS = Cube.CORNER_STICKERS, ES = Cube.EDGE_STICKERS;
    const faceOf = f => "ULFRBD"[f/9|0];
    // DEST[m][f] = 手 m の後、ステッカー f が移る位置
    const DEST = XD_MOVES.map(m => {
        const T = Cube.moveTable[m];
        const d = new Int8Array(54);
        for (let i=0; i<54; i++) d[T[i]] = i;
        return d;
    });
    const corOf = new Int8Array(54).fill(-1), corK = new Int8Array(54);
    CS.forEach((c, i) => c.forEach((f, k) => { corOf[f] = i; corK[f] = k; }));
    const edgOf = new Int8Array(54).fill(-1), edgK = new Int8Array(54);
    ES.forEach((e, i) => e.forEach((f, k) => { edgOf[f] = i; edgK[f] = k; }));

    // --- コーナー: c色ステッカーの位置(各位置で何番目のステッカーか)。8桁の3進数 → 番号
    const twVec = v => { let x = 0; for (let i=7; i>=0; i--) x = x*3+v[i]; return x; };
    const twTarget = {};
    for (const P of XD_AXES) {
        twTarget[P] = twVec(CS.map(c => c.findIndex(f => XD_AXIS_COLORS[P].includes(faceOf(f)))));
    }
    const twIndex = new Int16Array(6561).fill(-1);
    const twList = [];
    const twNext = (x, mi) => {
        const v = [];
        for (let i=0; i<8; i++) { v.push(x%3); x = x/3|0; }
        const n = new Array(8);
        for (let i=0; i<8; i++) {
            const g = DEST[mi][CS[i][v[i]]];
            n[corOf[g]] = corK[g];
        }
        return twVec(n);
    };
    {
        const q = [twTarget["U/D"]];
        twIndex[q[0]] = 0;
        twList.push(q[0]);
        for (let h=0; h<q.length; h++) {
            for (let mi=0; mi<18; mi++) {
                const y = twNext(q[h], mi);
                if (twIndex[y]<0) {
                    twIndex[y] = twList.length;
                    twList.push(y);
                    q.push(y);
                }
            }
        }
    }
    const NT = twList.length; // 2187
    const twMove = new Int16Array(NT*18);
    for (let t=0; t<NT; t++) {
        for (let mi=0; mi<18; mi++) {
            twMove[t*18+mi] = twIndex[twNext(twList[t], mi)];
        }
    }
    const twT = {};
    for (const P of XD_AXES) twT[P] = twIndex[twTarget[P]];

    // --- スライスエッジ(c色を持たない4本)の位置: 12ビット中4ビット → 番号(495)
    const cbIndex = new Int16Array(4096).fill(-1);
    const cbList = [];
    for (let x=0; x<4096; x++) {
        let b = 0;
        for (let i=0; i<12; i++) if (x>>i&1) b++;
        if (b==4) { cbIndex[x] = cbList.length; cbList.push(x); }
    }
    const NC = cbList.length; // 495
    const edgDestPos = XD_MOVES.map((m, mi) => ES.map(e => edgOf[DEST[mi][e[0]]]));
    const cbMove = new Int16Array(NC*18);
    for (let c=0; c<NC; c++) {
        for (let mi=0; mi<18; mi++) {
            let y = 0;
            for (let i=0; i<12; i++) if (cbList[c]>>i&1) y |= 1<<edgDestPos[mi][i];
            cbMove[c*18+mi] = cbIndex[y];
        }
    }
    const cbT = {};
    for (const P of XD_AXES) cbT[P] = cbIndex[XD_SLICE_POS[P].reduce((a, i) => a|1<<i, 0)];

    // --- エッジの向き: 各位置で「基準ステッカー」が何番目のステッカーにあるか (12ビット)
    const wMove = new Int16Array(4096*18);
    for (let x=0; x<4096; x++) {
        for (let mi=0; mi<18; mi++) {
            let y = 0;
            for (let i=0; i<12; i++) {
                const g = DEST[mi][ES[i][x>>i&1]];
                if (edgK[g]) y |= 1<<edgOf[g];
            }
            wMove[x*18+mi] = y;
        }
    }
    // 軸 e の EO: 主軸 B (e=F/B,R/L なら U/D、e=U/D なら F/B)。
    //  位置の基準面 = B の面があればそれ、なければ e の面。ピースの基準色 = B色があればそれ、なければ e色。
    const eoMain = {"F/B": "UD", "R/L": "UD", "U/D": "FB"};
    const eoPrimary = {};   // 位置ごとの基準面のステッカー番号(0/1)
    for (const e of XD_AXES) {
        eoPrimary[e] = ES.map(p => {
            const k = p.findIndex(f => eoMain[e].includes(faceOf(f)));
            return k>=0 ? k : p.findIndex(f => XD_AXIS_COLORS[e].includes(faceOf(f)));
        });
    }
    const eoGood = {};      // w → Good な位置のビット
    for (const e of XD_AXES) {
        const g = new Int16Array(4096);
        for (let x=0; x<4096; x++) {
            let y = 0;
            for (let i=0; i<12; i++) if ((x>>i&1)==eoPrimary[e][i]) y |= 1<<i;
            g[x] = y;
        }
        eoGood[e] = g;
    }
    const wAllGood = {};
    for (const e of XD_AXES) wAllGood[e] = eoPrimary[e].reduce((a, k, i) => a|k<<i, 0);

    // --- 枝刈り表
    function bfs(n1, n2, move1, move2, start) {
        const dist = new Int8Array(n1*n2).fill(-1);
        const q = new Int32Array(n1*n2);
        let head = 0, tail = 0;
        dist[start] = 0;
        q[tail++] = start;
        while (head<tail) {
            const s = q[head++];
            const a = s/n2|0, b = s%n2, d = dist[s]+1;
            for (let mi=0; mi<18; mi++) {
                const t = move1[a*18+mi]*n2+move2[b*18+mi];
                if (dist[t]<0) {
                    dist[t] = d;
                    q[tail++] = t;
                }
            }
        }
        return dist;
    }
    const prTw = {}, prEO = {};
    for (const P of XD_AXES) {
        prTw[P] = bfs(NT, NC, twMove, cbMove, twT[P]*NC+cbT[P]);
    }
    // 本当の DR(c軸) の EO 条件: c軸と直交する軸の EO(c=U/D なら F/B)
    const drEOAxis = {"U/D": "F/B", "F/B": "U/D", "R/L": "U/D"};
    for (const c of XD_AXES) {
        prEO[c] = bfs(4096, NC, wMove, cbMove, wAllGood[drEOAxis[c]]*NC+cbT[c]);
    }

    // 盤面(ステッカー)から座標を読む
    function readTw(C, c) {
        const cols = XD_AXIS_COLORS[c];
        return twIndex[twVec(CS.map(p => p.findIndex(f => cols.includes(C[f]))))];
    }
    function readCb(C, c) {
        const cols = XD_AXIS_COLORS[c];
        let x = 0;
        ES.forEach((p, i) => { if (!cols.includes(C[p[0]]) && !cols.includes(C[p[1]])) x |= 1<<i; });
        return cbIndex[x];
    }
    function readW(C, e) {
        const main = eoMain[e], ax = XD_AXIS_COLORS[e];
        let x = 0;
        ES.forEach((p, i) => {
            const a = C[p[0]], b = C[p[1]];
            let k;
            if (main.includes(a)) k = 0;
            else if (main.includes(b)) k = 1;
            else k = ax.includes(a) ? 0 : 1;
            if (k) x |= 1<<i;
        });
        return x;
    }
    // fe: c色エッジのうち、c色ステッカーが P の面にない本数
    function countFE(C, c, P) {
        const cols = XD_AXIS_COLORS[c], pf = XD_AXIS_COLORS[P];
        let n = 0;
        for (const p of ES) {
            for (const f of p) {
                if (cols.includes(C[f]) && !pf.includes(faceOf(f))) n++;
            }
        }
        return n;
    }
    const cbMask = Int16Array.from(cbList);

    // RZP-Xs の DRM 用: twist ごとの「P面にc色がないコーナー」の数、P の中層のビット
    const bcTab = {}, sliceMask = {};
    for (const P of XD_AXES) {
        const tv = []; let x = twTarget[P];
        for (let i=0; i<8; i++) { tv.push(x%3); x = x/3|0; }
        const tab = new Int8Array(NT);
        for (let t=0; t<NT; t++) {
            let y = twList[t], n = 0;
            for (let i=0; i<8; i++) { if (y%3!=tv[i]) n++; y = y/3|0; }
            tab[t] = n;
        }
        bcTab[P] = tab;
        sliceMask[P] = XD_SLICE_POS[P].reduce((a, i) => a|1<<i, 0);
    }

    XD = {NT, NC, twMove, cbMove, wMove, twT, cbT, eoGood, wAllGood, prTw, prEO, drEOAxis, bcTab, sliceMask,
        readTw, readCb, readW, countFE, cbMask};
    return XD;
}

function popcount12(x) {
    let n = 0;
    for (; x; x &= x-1) n++;
    return n;
}

// 手順の中の「向かい合う2面を続けて四分の一回転する組」(= スライス + 持ち替え)の数
function xdPairCount(moves) {
    let n = 0;
    for (let i=0; i+1<moves.length; i++) {
        const a = moves[i], b = moves[i+1];
        if (a[1]!="2" && b[1]!="2" && a[0]!=b[0] && XD_FACE_AXIS[a[0]]==XD_FACE_AXIS[b[0]]) {
            n++;
            i++;
        }
    }
    return n;
}

// 同じ面の連続、向かい合う面の逆順(D の後の U など)を禁止
function xdAllowed(mi, lastFace) {
    const f = mi/3|0;
    if (lastFace<0) return true;
    if (f==lastFace) return false;
    if ((f>>1)==(lastFace>>1) && f<lastFace) return false;
    return true;
}

function searchXDR(scramble, opt, eos = []) {
    const X = xdInit();
    const sides = opt.niss=="both" ? ["normal", "inverse"] : [opt.niss];
    const results = [];
    const seen = new Set();
    const t0 = Date.now();
    let nodes = 0, timedOut = false;
    // 途中までのルート(EDH のツリーと同じように表示する)
    const seos = [];        // 探した sEO
    const partials = [];    // DR-Xs まで(スライス修正で DR にできなかった)
    // DR-Xs まで止まりのルートも、設定した種類のどれかになりうるものだけ
    const partialTypeOK = (e, c) => e==c ? (opt.types.wrong || opt.types.pseudo) : (opt.types.fe || opt.types.pseudo || opt.types.eofree);

    for (const side of sides) {
        const base = side=="normal" ? [...scramble] : reverse(scramble);
        const startCube = new Cube();
        for (const m of base) startCube.move(m);

        // ---- stage 1: sEO を列挙(短い順、同じ組み合わせが手前で成立していれば除く)
        const starts = [];
        const combos = [];
        for (const c of XD_AXES) {
            for (const e of XD_AXES) {
                const wrong = e==c;
                if (wrong && !opt.types.wrong && !opt.types.pseudo) continue;
                if (!wrong && !opt.types.fe && !opt.types.pseudo && !opt.types.eofree) continue;
                for (const mis of [false, true]) {
                    combos.push({c, e, mis});
                }
            }
        }
        const seoOK = (C, cb) => {
            const ok = [];
            const cache = {};
            for (const k of combos) {
                if (!(k.e in cache)) cache[k.e] = X.eoGood[k.e][X.readW(C, k.e)];
                const mask = X.cbMask[cb[k.c]];
                const g = cache[k.e] & mask;
                if (k.mis ? g==0 : g==mask) ok.push(k);
            }
            return ok;
        };
        {
            const cube = new Cube();
            cube.C = [...startCube.C];
            const path = [];
            // satisfied: 手前(prefix)で既に成立した組み合わせ。それを延ばしたものは数えない。
            const rec = (depth, lastFace, satisfied) => {
                const cb = {};
                for (const c of XD_AXES) cb[c] = X.readCb(cube.C, c);
                const now = new Set(satisfied);
                for (const k of seoOK(cube.C, cb)) {
                    const key = `${k.c}${k.e}${k.mis}`;
                    if (satisfied.has(key)) continue;
                    now.add(key);
                    starts.push({...k, seo: [...path]});
                }
                if (depth==opt.seoMaxDepth) return;
                for (let mi=0; mi<18; mi++) {
                    if (!xdAllowed(mi, lastFace)) continue;
                    cube.move(XD_MOVES[mi]);
                    path.push(XD_MOVES[mi]);
                    rec(depth+1, mi/3|0, now);
                    path.pop();
                    cube.undo();
                }
            };
            rec(0, -1, new Set());
        }
        for (const st of starts) st.pre = [];
        // EDH の EO(通常のEO)からも始める。EO は全スライスの sEO を満たす。
        //  inverse 側の手(括弧内)は normal 側の前に回す手(premove)として扱う。
        if (side=="normal" && opt.useEO) {
            for (const eo of eos) {
                for (const c of XD_AXES) {
                    starts.push({c, e: eo.axis, mis: false, seo: [...eo.normal], pre: [...eo.inverse], fromEO: true});
                }
            }
        }
        starts.sort((a, b) => a.seo.length+a.pre.length-(b.seo.length+b.pre.length));

        // ---- stage 2: sEO を保つ手で DR-Xs へ
        let used = 0;
        for (const st of starts) {
            if (used>=opt.seoMaxNumber) break;
            used++;
            st.id = side[0]+used;
            seos.push({id: st.id, side, c: st.c, e: st.e, mis: st.mis, seo: st.seo, pre: st.pre, fromEO: !!st.fromEO});
            const cube = new Cube();
            if (st.pre.length>0) {
                for (const m of reverse(st.pre)) cube.move(m);
                for (const m of base) cube.move(m);
            } else {
                cube.C = [...startCube.C];
            }
            const Cs = [...cube.C];
            for (const m of st.seo) cube.move(m);
            const C0 = [...cube.C];
            const c = st.c, e = st.e;
            const tw0 = X.readTw(C0, c), cb0 = X.readCb(C0, c), w0 = X.readW(C0, e);
            if (tw0<0 || cb0<0) continue;
            const fullEO = XD_AXES.some(a => a!=c && X.eoGood[a][X.readW(C0, a)]==4095);
            const goodE = X.eoGood[e];
            const path = [];
            const maxD = opt.xsMaxDepth-st.seo.length-st.pre.length;
            if (maxD<0) continue;
            const lastFace0 = st.seo.length>0 ? XD_FACES.indexOf(st.seo[st.seo.length-1][0]) : -1;

            const leaf = (P) => {
                const cc = new Cube();
                cc.C = [...C0];
                for (const m of path) cc.move(m);
                const fe = X.countFE(cc.C, c, P);
                // drBadEdge はスライスエッジの向きを見ないので、EO も確かめる。
                const isDR = cc.drBadCorner(c)==0 && cc.drBadEdge(c)==0 && X.eoGood[X.drEOAxis[c]][X.readW(cc.C, X.drEOAxis[c])]==4095;
                if (isDR && fullEO) return;   // EO→DR は EDH で見つかる
                const all = [...st.seo, ...path];
                const key = side+":"+st.pre.join(" ")+"|"+all.join(" ");
                if (seen.has(key)) return;
                seen.add(key);
                // RZP-Xs: sEO の後のどこまでを RZP とするか(DRM と DR trigger の設定で決める)
                const split = xdChooseRZPSplit(C0, path, c, e, P, st.seo.length+st.pre.length, opt);
                if (!split) return;
                // ---- stage 3: 本当の DR(c軸)へ
                const fixes = isDR ? [[]] : xdFix(X, cc.C, c, path.length>0 ? XD_FACES.indexOf(path[path.length-1][0]) : lastFace0,
                    Math.min(opt.fixMaxDepth, opt.drMaxDepth-all.length-st.pre.length));
                // DR-Xs の後に NISS: 反対側でスライス修正(DR)
                //  反対側では「c の色が P の面」が「P の色が c の面」になるので、DR の軸は P(と c)を試す。
                let fixesSw = [];
                const other = side=="normal" ? "inverse" : "normal";
                if (opt.fixSwitch && !isDR) {
                    const otherMoves = side=="normal" ? st.pre : [];
                    const oc = xdSideCube(other, scramble, otherMoves, all);
                    const lf = otherMoves.length>0 ? XD_FACES.indexOf(otherMoves[otherMoves.length-1][0]) : -1;
                    fixesSw = xdFixSwitched(X, oc.C, P, c, lf, Math.min(opt.fixMaxDepth, opt.drMaxDepth-all.length-st.pre.length));
                }
                for (const {fix, axis: drAxis} of fixesSw) {
                    const xs = xdPairCount(fix);
                    const kind = fe==8 && xs==2 ? "pseudo" : (e==drAxis ? "wrong" : (xs==0 ? "eofree" : "fe"));
                    if (!opt.types[kind]) continue;
                    results.push({
                        seoId: st.id, side, fixSide: other, drAxis, c, e, mis: st.mis, kind, P, fe, xs,
                        seo: st.seo, pre: st.pre, fromEO: !!st.fromEO,
                        rzpMoves: path.slice(0, split.r), rzpDRM: split.drm, trigger: split.trigger,
                        xsMoves: path.slice(split.r), fix,
                        total: all.length+fix.length+st.pre.length,
                    });
                }
                if (fixes.length==0 && fixesSw.length==0 && partialTypeOK(e, c)) {
                    partials.push({
                        seoId: st.id, side, c, e, mis: st.mis, kind: null, P, fe, xs: null,
                        seo: st.seo, pre: st.pre, fromEO: !!st.fromEO,
                        rzpMoves: path.slice(0, split.r), rzpDRM: split.drm, trigger: split.trigger,
                        xsMoves: path.slice(split.r), fix: null,
                        total: all.length+st.pre.length,
                    });
                }
                for (const fix of fixes.slice(0, 1)) {
                    // X = スライス修正で使った「向かい合う面の四分の一回転の組」の数
                    const xs = xdPairCount(fix);
                    // 種類: pseudo DR(8fe を2スライスで DR) > wrong-axis(EO軸 = DR軸) > EO-free(スライス不要) > DR-fe
                    const kind = fe==8 && xs==2 ? "pseudo" : (e==c ? "wrong" : (xs==0 ? "eofree" : "fe"));
                    if (!opt.types[kind]) continue;
                    if (xdEDHFindable(X, Cs, [...all, ...fix], c, opt.edhEOMaxDepth-st.pre.length)) continue;
                    results.push({
                        seoId: st.id, side, c, e, mis: st.mis, kind, P, fe, xs,
                        seo: st.seo, pre: st.pre, fromEO: !!st.fromEO,
                        rzpMoves: path.slice(0, split.r), rzpDRM: split.drm, trigger: split.trigger,
                        xsMoves: path.slice(split.r), fix,
                        total: all.length+fix.length+st.pre.length,
                    });
                }
            };

            const dfs = (depth, tw, cb, w, lastFace) => {
                if ((++nodes & 4095)==0 && Date.now()-t0>opt.timeLimit) {
                    timedOut = true;
                }
                if (timedOut) return;
                for (const P of XD_AXES) {
                    if (tw==X.twT[P] && cb==X.cbT[P]) {
                        leaf(P);
                        return;
                    }
                }
                if (depth==maxD) return;
                let h = 99;
                for (const P of XD_AXES) h = Math.min(h, X.prTw[P][tw*X.NC+cb]);
                if (depth+h>maxD) return;
                for (let mi=0; mi<18; mi++) {
                    if (!xdAllowed(mi, lastFace)) continue;
                    const ncb = X.cbMove[cb*18+mi], nw = X.wMove[w*18+mi];
                    const mask = X.cbMask[ncb], g = goodE[nw] & mask;
                    if (st.mis ? g!=0 : g!=mask) continue;   // sEO を崩す手は使わない
                    path.push(XD_MOVES[mi]);
                    dfs(depth+1, X.twMove[tw*18+mi], ncb, nw, mi/3|0);
                    path.pop();
                }
            };
            dfs(0, tw0, cb0, w0, lastFace0);
            if (timedOut) break;

            // ---- RZP-Xs の後に NISS: 反対側に切り替えて DR-Xs → DR
            //  RZP-Xs(sEO を保つ手、選んだ DRM)まではこの側、その後は反対側で探す。
            //  DRM(悪いコーナー・エッジの数)は NISS で変わらない。
            if (opt.switchAfterRZP && used<=opt.switchStarts) {
                const rzpRel = Math.min(Math.min(opt.rzpMaxDepth, opt.xsMaxDepth)-st.seo.length-st.pre.length,
                    opt.rzpStepMax===undefined ? 99 : opt.rzpStepMax);
                const sel = (opt.rzpDRMs || Object.keys(XDR_TRIGGERS)).filter(k => k!="other" && k!="0e0c");
                const cands = [];
                // 浅い順に RZP-Xs の候補を集める
                const enumR = (depth, target, tw, cb, w, lastFace) => {
                    if (cands.length>=opt.switchPerStart) return;
                    if (depth==target) {
                        // NISS で悪いコーナー・エッジの数が変わらないのは P = c 軸(センターが合う向き)のとき
                        for (const P of [c]) {
                            const be = 2*(4-popcount12(X.cbMask[cb] & X.sliceMask[P]));
                            const drm = `${be}e${X.bcTab[P][tw]}c`;
                            const keys = sel.filter(k => k.split("_")[0]==drm);
                            if (keys.length>0) cands.push({path: [...path], P, drm, keys});
                        }
                        return;
                    }
                    for (let mi=0; mi<18; mi++) {
                        if (!xdAllowed(mi, lastFace)) continue;
                        const ncb = X.cbMove[cb*18+mi], nw = X.wMove[w*18+mi];
                        const mask = X.cbMask[ncb], g = goodE[nw] & mask;
                        if (st.mis ? g!=0 : g!=mask) continue;
                        path.push(XD_MOVES[mi]);
                        enumR(depth+1, target, X.twMove[tw*18+mi], ncb, nw, mi/3|0);
                        path.pop();
                    }
                };
                for (let d=0; d<=rzpRel && cands.length<opt.switchPerStart; d++) {
                    enumR(0, d, tw0, cb0, w0, lastFace0);
                }
                const other = side=="normal" ? "inverse" : "normal";
                for (const cd of cands) {
                    if (timedOut) break;
                    const mS = [...st.seo, ...cd.path];          // この側の手
                    const mO = side=="normal" ? st.pre : [];     // 反対側の手(EOの括弧内)
                    const oc = new Cube();
                    if (side=="normal") {
                        for (const m of reverse(mS)) oc.move(m);
                        for (const m of reverse(scramble)) oc.move(m);
                        for (const m of mO) oc.move(m);
                    } else {
                        for (const m of reverse(mS)) oc.move(m);
                        for (const m of scramble) oc.move(m);
                    }
                    const OC = [...oc.C];
                    const usedN = mS.length+mO.length;
                    const maxD2 = opt.xsMaxDepth-usedN;
                    if (maxD2<1) continue;
                    const P = cd.P;
                    const lf2 = mO.length>0 ? XD_FACES.indexOf(mO[mO.length-1][0]) : -1;
                    const p2 = [];
                    const leaf2 = () => {
                        const cc = new Cube();
                        cc.C = [...OC];
                        for (const m of p2) cc.move(m);
                        let trigger = null;
                        if (opt.restrictTrigger) {
                            trigger = xdTriggerOK(p2, cd.drm, cd.keys, P, e);
                            if (trigger===null) return;
                        }
                        const fe = X.countFE(cc.C, c, P);
                        const isDR = cc.drBadCorner(c)==0 && cc.drBadEdge(c)==0 && X.eoGood[X.drEOAxis[c]][X.readW(cc.C, X.drEOAxis[c])]==4095;
                        const key = side+":"+st.pre.join(" ")+"|"+mS.join(" ")+"|sw|"+p2.join(" ");
                        if (seen.has(key)) return;
                        seen.add(key);
                        const fixes = isDR ? [[]] : xdFix(X, cc.C, c, p2.length>0 ? XD_FACES.indexOf(p2[p2.length-1][0]) : lf2,
                            Math.min(opt.fixMaxDepth, opt.drMaxDepth-usedN-p2.length));
                        // DR-Xs の後に NISS: もとの側(side)でスライス修正
                        let fixesSw = [];
                        if (opt.fixSwitch && !isDR) {
                            const oc = xdSideCube(side, scramble, mS, [...mO, ...p2]);
                            const lf = mS.length>0 ? XD_FACES.indexOf(mS[mS.length-1][0]) : -1;
                            fixesSw = xdFixSwitched(X, oc.C, P, c, lf, Math.min(opt.fixMaxDepth, opt.drMaxDepth-usedN-p2.length));
                        }
                        for (const {fix, axis: drAxis} of fixesSw) {
                            const xs = xdPairCount(fix);
                            const kind = fe==8 && xs==2 ? "pseudo" : (e==drAxis ? "wrong" : (xs==0 ? "eofree" : "fe"));
                            if (!opt.types[kind]) continue;
                            results.push({
                                seoId: st.id, side, xsSide: other, fixSide: side, drAxis, c, e, mis: st.mis, kind, P, fe, xs,
                                seo: st.seo, pre: st.pre, fromEO: !!st.fromEO,
                                rzpMoves: cd.path, rzpDRM: cd.drm, trigger,
                                xsMoves: [...p2], fix,
                                total: usedN+p2.length+fix.length,
                            });
                        }
                        if (fixes.length==0 && fixesSw.length==0 && partialTypeOK(e, c)) {
                            partials.push({
                                seoId: st.id, side, xsSide: other, c, e, mis: st.mis, kind: null, P, fe, xs: null,
                                seo: st.seo, pre: st.pre, fromEO: !!st.fromEO,
                                rzpMoves: cd.path, rzpDRM: cd.drm, trigger,
                                xsMoves: [...p2], fix: null,
                                total: usedN+p2.length,
                            });
                        }
                        for (const fix of fixes.slice(0, 1)) {
                            const xs = xdPairCount(fix);
                            const kind = fe==8 && xs==2 ? "pseudo" : (e==c ? "wrong" : (xs==0 ? "eofree" : "fe"));
                            if (!opt.types[kind]) continue;
                            results.push({
                                seoId: st.id, side, xsSide: other, c, e, mis: st.mis, kind, P, fe, xs,
                                seo: st.seo, pre: st.pre, fromEO: !!st.fromEO,
                                rzpMoves: cd.path, rzpDRM: cd.drm, trigger,
                                xsMoves: [...p2], fix,
                                total: usedN+p2.length+fix.length,
                            });
                        }
                    };
                    const tw1 = X.readTw(OC, c), cb1 = X.readCb(OC, c);
                    if (tw1<0 || cb1<0) continue;
                    const dfs2 = (depth, tw, cb, lastFace) => {
                        if ((++nodes & 4095)==0 && Date.now()-t0>opt.timeLimit) timedOut = true;
                        if (timedOut) return;
                        if (tw==X.twT[P] && cb==X.cbT[P]) {
                            if (depth>0) leaf2();
                            return;
                        }
                        if (depth==maxD2) return;
                        if (depth+X.prTw[P][tw*X.NC+cb]>maxD2) return;
                        for (let mi=0; mi<18; mi++) {
                            if (!xdAllowed(mi, lastFace)) continue;
                            p2.push(XD_MOVES[mi]);
                            dfs2(depth+1, X.twMove[tw*18+mi], X.cbMove[cb*18+mi], mi/3|0);
                            p2.pop();
                        }
                    };
                    dfs2(0, tw1, cb1, lf2);
                }
            }
        }
    }
    results.sort((a, b) => a.total-b.total || a.seo.length+a.xsMoves.length-(b.seo.length+b.xsMoves.length));
    results.timedOut = timedOut;
    // DR-Xs 止まりは sEO ごとに短い順で opt.partialPerSEO 件まで
    partials.sort((a, b) => a.total-b.total);
    const perSeo = {};
    results.partials = partials.filter(p => {
        const n = perSeo[p.seoId] || 0;
        if (n>=opt.partialPerSEO) return false;
        perSeo[p.seoId] = n+1;
        return true;
    });
    results.seos = seos;
    return results;
}

// EDH(EO → EOを保つ手で DR)で見つかる形なら true。
//  ある時点で c軸と直交する軸 a の EO が揃い、そこから先に a軸の四分の一回転がない。
function xdEDHFindable(X, C0, moves, c, eoMaxDepth) {
    const cube = new Cube();
    cube.C = [...C0];
    const axes = XD_AXES.filter(a => a!=c);
    for (let p=0; p<=moves.length; p++) {
        if (p>0) cube.move(moves[p-1]);
        if (p>eoMaxDepth) break;
        for (const a of axes) {
            if (X.eoGood[a][X.readW(cube.C, a)]!=4095) continue;
            const rest = moves.slice(p);
            if (rest.every(m => XD_FACE_AXIS[m[0]]!=a || m[1]=="2")) return true;
        }
    }
    return false;
}

// ---- non-EDH: RZP-Xs と DR trigger
// 選べるトリガー(EDH の Special RZP と同じ一覧 + 標準)。キーの "_" より前が DRM(e が先の表記)。
const XDR_TRIGGERS = {
    "0e0c": "", "4e4c": "R", "2e3c": "R U R", "2e4c": "R U2 R",
    "6e4c": "R U2 L", "8e7c": "R U L", "8e8c": "R L", "4e7c": "R U D2 R", "6e3c": "R U D2 L",
    "4e5c_1": "R U F2 R", "4e5c_2": "R U' F2 R", "4e5c_3": "R F2 U R", "4e5c_4": "R F2 U' R",
    "4e6c_1": "R U D R", "4e6c_2": "R U' D R",
    "4e3c_1": "R U' F2 B2 L", "4e3c_2": "R U L D2 L", "4e3c_3": "R F2 B2 U' L", "4e3c_4": "R U L U2 R",
    "4e3c_5": "R U F2 D2 L", "4e3c_6": "R D' R U' R", "4e3c_7": "R F2 R D R", "4e3c_8": "R U F2 U2 R",
    "4e3c_9": "R U2 B2 U R", "4e3c_10": "R U2 L U R", "4e3c_11": "R' U' R' U' R",
};
const XDR_KNOWN_DRMS = [...new Set(Object.keys(XDR_TRIGGERS).map(k => k.split("_")[0]))];

// P軸についての DRM(fe は無視)。e が先の表記 "4e4c"
function xdDRM(C, c, P) {
    const cols = XD_AXIS_COLORS[c], pf = XD_AXIS_COLORS[P];
    const faceOf = f => "ULFRBD"[f/9|0];
    let bc = 0;
    for (const p of Cube.CORNER_STICKERS) {
        const f = p.find(x => pf.includes(faceOf(x)));
        if (!cols.includes(C[f])) bc++;
    }
    let be = 0;
    for (const i of XD_SLICE_POS[P]) {
        const p = Cube.EDGE_STICKERS[i];
        if (cols.includes(C[p[0]]) || cols.includes(C[p[1]])) be += 2;
    }
    return `${be}e${bc}c`;
}

// RZP-Xs の時点の盤面を数えた、実際の DR-○c○e。
//  xdDRM はトリガーを選ぶための分類で、その場で反転しているエッジ(fe)を数えない。画面にはこちらを出す。
//   e, c   : c の色を P の面で見たときの bad edge(fe を含む)と bad corner
//   fe     : そのうち、位置は合っていて反転しているだけのエッジ
//   ce, cc : センター基準で c 軸の DR として数えた値(P が c と違うときは上と別の数になる)
function xdRealDRM(scramble, r) {
    if (r.cofirst || !r.rzpMoves || !r.rzpDRM) return null;
    const mine = [...r.seo, ...r.rzpMoves];
    const cube = r.side=="normal" ? xdSideCube("normal", scramble, [...mine], r.pre) : xdSideCube("inverse", scramble, [...mine], r.pre);
    const cols = XD_AXIS_COLORS[r.c], pf = XD_AXIS_COLORS[r.P];
    const faceOf = f => "ULFRBD"[f/9|0];
    let c = 0, e = 0, fe = 0;
    for (const p of Cube.CORNER_STICKERS) if (!cols.includes(cube.C[p.find(x => pf.includes(faceOf(x)))])) c++;
    for (const p of Cube.EDGE_STICKERS) {
        const f = p.find(x => pf.includes(faceOf(x)));
        const has = p.some(x => cols.includes(cube.C[x]));
        if (f===undefined) { if (has) e++; }
        else if (!cols.includes(cube.C[f])) { e++; if (has) fe++; }
    }
    return {e, c, fe, ce: cube.drBadEdge(r.c), cc: cube.drBadCorner(r.c)};
}

// アルゴの形が一致するか(R/L = トリガー軸、U/D = DR軸、F/B = EO軸。四分の一回転の向きは問わない)
function xdAlgMatch(win, alg, lastAxis, P, e) {
    const a = alg.split(" ");
    if (a.length!=win.length) return false;
    const third = XD_AXES.find(x => x!=lastAxis && x!=P);
    const axes = [lastAxis, P, third];                 // アルゴの R/L, U/D, F/B に対応する軸
    const letters = [["R", "L"], ["U", "D"], ["F", "B"]];
    for (let flip=0; flip<8; flip++) {
        const faceMap = {};
        for (let i=0; i<3; i++) {
            const pair = axes[i].split("/");
            const sw = flip>>i&1;
            faceMap[letters[i][0]] = pair[sw];
            faceMap[letters[i][1]] = pair[1-sw];
        }
        let ok = true;
        for (let k=0; k<a.length && ok; k++) {
            if (faceMap[a[k][0]]!=win[k][0]) ok = false;
            else if ((a[k][1]=="2")!=(win[k][1]=="2")) ok = false;
        }
        if (ok) return true;
    }
    return false;
}

// rest(RZP-Xs から DR-Xs までの手)が [DR moves*] + [トリガー] になっているか
function xdTriggerOK(rest, drm, keys, P, e) {
    if (drm=="0e0c") {
        return rest.length==0 ? "" : null;
    }
    if (rest.length==0) return null;
    const last = rest[rest.length-1];
    if (last[1]=="2") return null;
    const lastAxis = XD_FACE_AXIS[last[0]];
    if (lastAxis==P) return null;
    const isLastAxisQT = m => XD_FACE_AXIS[m[0]]==lastAxis && m[1]!="2";
    const spec = getTriggerSpec(drm);
    if (spec) {
        const classify = m => {
            const half = m[1]=="2", ax = XD_FACE_AXIS[m[0]];
            if (ax==P) return half ? "dr-ht" : "dr-qt";
            if (ax==e) return half ? "eo-ht" : "eo-qt";
            return null;
        };
        const n = spec.n;
        if (rest.length<n) return null;
        if (rest.slice(0, rest.length-n).some(isLastAxisQT)) return null;
        if (!checkTriggerWindow(rest.slice(-n), spec, isLastAxisQT, isLastAxisQT, classify)) return null;
        // 選ばれたアルゴのうち形が一致するもの(なければ DRM の標準の形)
        const hit = keys.find(k => xdAlgMatch(rest.slice(-XDR_TRIGGERS[k].split(" ").length), XDR_TRIGGERS[k], lastAxis, P, e));
        if (keys.length>0 && keys.every(k => k.includes("_")) && !hit) return null;
        return rest.slice(-n).join(" ");
    }
    for (const k of keys) {
        const alg = XDR_TRIGGERS[k];
        const n = alg.split(" ").length;
        if (rest.length<n) continue;
        if (rest.slice(0, rest.length-n).some(isLastAxisQT)) continue;
        if (xdAlgMatch(rest.slice(-n), alg, lastAxis, P, e)) return rest.slice(-n).join(" ");
    }
    return null;
}

// sEO の後の手 path を RZP-Xs と DR-Xs に分ける。
//  RZP-Xs の DRM が選ばれた一覧にあり(「その他」を選んでいれば一覧外も可)、
//  Restrict DR trigger なら DR-Xs の手がそのトリガーの形になる、最も早い位置。
function xdChooseRZPSplit(C0, path, c, e, P, used, opt) {
    const cube = new Cube();
    cube.C = [...C0];
    const drms = [xdDRM(cube.C, c, P)];
    for (const m of path) {
        cube.move(m);
        drms.push(xdDRM(cube.C, c, P));
    }
    const maxR = Math.min(path.length, opt.rzpMaxDepth-used, opt.rzpStepMax===undefined ? 99 : opt.rzpStepMax);
    const sel = opt.rzpDRMs || ["other", ...Object.keys(XDR_TRIGGERS)];
    for (let r=0; r<=maxR; r++) {
        const drm = drms[r];
        const keys = sel.filter(k => k.split("_")[0]==drm);
        const known = XDR_KNOWN_DRMS.includes(drm);
        if (keys.length==0 && !(!known && sel.includes("other"))) continue;
        let trigger = null;
        if (opt.restrictTrigger) {
            if (!known) continue;
            trigger = xdTriggerOK(path.slice(r), drm, keys, P, e);
            if (trigger===null) continue;
        }
        return {r, drm, trigger};
    }
    return null;
}

// DR-Xs から本当の DR(c軸)まで。最短の手順を最大4通り。
function xdFix(X, C, c, lastFace0, maxDepth, extraGoal = null, maxSols = 4) {
    const tw0 = X.readTw(C, c), cb0 = X.readCb(C, c);
    const ea = X.drEOAxis[c];
    const w0 = X.readW(C, ea);
    const goal = X.wAllGood[ea];
    const sols = [];
    const path = [];
    const dfs = (depth, maxD, tw, cb, w, lastFace) => {
        if (tw==X.twT[c] && cb==X.cbT[c] && w==goal) {
            const cc = new Cube();
            cc.C = [...C];
            for (const m of path) cc.move(m);
            if (cc.drBadCorner(c)==0 && cc.drBadEdge(c)==0 && (!extraGoal || extraGoal(path))) {
                sols.push([...path]);
            }
            return;
        }
        if (depth==maxD) return;
        const h = Math.max(X.prTw[c][tw*X.NC+cb], X.prEO[c][w*X.NC+cb]);
        if (depth+h>maxD) return;
        for (let mi=0; mi<18 && sols.length<maxSols; mi++) {
            if (!xdAllowed(mi, lastFace)) continue;
            path.push(XD_MOVES[mi]);
            dfs(depth+1, maxD, X.twMove[tw*18+mi], X.cbMove[cb*18+mi], X.wMove[w*18+mi], mi/3|0);
            path.pop();
        }
    };
    for (let d=1; d<=maxDepth && sols.length==0; d++) {
        dfs(0, d, tw0, cb0, w0, lastFace0);
    }
    return sols;
}

// ===== スライス修正を HTR の後に回すパターン =====
//  DR-Xs(センターずれ・fe あり)のまま、DR-Xs の軸 P で HTR(コーナー)を作り、その後でスライス修正して DR、
//  最後に finish。HTR はスライス(U D' のずれ)を無視して判定する。
let LATE_PRUNE = null;
function latePrune() {
    if (LATE_PRUNE) return LATE_PRUNE;
    ensurePostDRTables();
    const iU = FIN_MOVES.indexOf("U"), iD = FIN_MOVES.indexOf("D'");
    // HTR(コーナー + U/D層エッジの位置。U D' のずれ = スライス・センターのずれは無視)
    const goal = new Set(), cGoal = new Set(), eGoal = new Set();
    for (const k of postDRTable.keys()) {
        let c = Math.floor(k/40320), e1 = k%40320;
        for (let r=0; r<4; r++) {
            goal.add(c*40320+e1); cGoal.add(c); eGoal.add(e1);
            c = FIN_CT[iD][FIN_CT[iU][c]];
            e1 = FIN_E1T[iD][FIN_E1T[iU][e1]];
        }
    }
    const bfs = (g, T) => {
        const d = new Int8Array(40320).fill(-1);
        let q = [...g];
        for (const x of q) d[x] = 0;
        for (let depth=0; q.length>0; depth++) {
            const nq = [];
            for (const x of q) {
                for (let mi=0; mi<FIN_MOVES.length; mi++) {
                    const y = T[mi][x];
                    if (d[y]<0) { d[y] = depth+1; nq.push(y); }
                }
            }
            q = nq;
        }
        return d;
    };
    LATE_PRUNE = {goal, dc: bfs(cGoal, FIN_CT), de: bfs(eGoal, FIN_E1T)};
    return LATE_PRUNE;
}
// U/D層エッジの位置(向きは無視 = fe があっても読める)
function readE1Unordered(cube) {
    const E1I = [[1, 37], [3, 10], [5, 28], [7, 19], [46, 25], [48, 16], [50, 34], [52, 43]];
    const E1F = {"UB": 0, "UL": 1, "UR": 2, "UF": 3, "DF": 4, "DL": 5, "DR": 6, "DB": 7};
    const E1 = [];
    for (const [a, b] of E1I) {
        const x = cube.C[a], y = cube.C[b];
        const id = E1F[x+y] ?? E1F[y+x];
        if (id===undefined) return -1;
        E1.push(id);
    }
    return perm2index8(E1);
}
// 面の記号を DR軸 P を U/D に向けた座標へ(fixAxisMove と同じ)/ 元に戻す
const XD_FIX = {
    "U/D": {"F": "F", "B": "B", "R": "R", "L": "L", "U": "U", "D": "D"},
    "F/B": {"F": "U", "B": "D", "R": "R", "L": "L", "U": "B", "D": "F"},
    "R/L": {"F": "F", "B": "B", "R": "U", "L": "D", "U": "L", "D": "R"},
};
const XD_UNFIX = {};
for (const a of XD_AXES) {
    XD_UNFIX[a] = {};
    for (const [k, v] of Object.entries(XD_FIX[a])) XD_UNFIX[a][v] = k;
}
// ルートの手(normal / inverse)。fix を含めるかどうか
// DR-Xs の後に NISS したときのスライス修正。反対側の盤面は「P の色が c の面」なので、
// DR の軸は P(反対側で色と面がそろう軸)にする。最短のものを1つ返す。
function xdFixSwitched(X, C, P, c, lastFace, maxDepth) {
    const out = [];
    for (const axis of [P]) {
        const f = xdFix(X, C, axis, lastFace, maxDepth, null, 1);
        if (f.length>0) out.push({fix: f[0], axis});
    }
    return out;
}

// DR-Xs(c の色が P の面にそろう、センターは無視)のコーナーの DR case(4b5 など)。
//  c 軸を P 軸へ移す回転の色の置き換えをコーナーにだけ行い、P 軸の DR として HTR subset を求める。
const XD_AXIS_FACES = {"U/D": [0, 5], "F/B": [2, 4], "R/L": [3, 1]};
function xdCornerCase(C, c, P) {
    try {
        const solved = new Cube();
        const col = f => solved.C[f*9+4];
        const map = {};
        for (let f=0; f<6; f++) map[col(f)] = col(f);
        if (c!=P) {
            // c0→P0, c1→P1, P0→c1, P1→c0(第3の軸まわりの 90° 回転)
            const [c0, c1] = XD_AXIS_FACES[c], [p0, p1] = XD_AXIS_FACES[P];
            map[col(c0)] = col(p0); map[col(c1)] = col(p1);
            map[col(p0)] = col(c1); map[col(p1)] = col(c0);
        }
        const cube = new Cube();
        const centers = [4, 13, 22, 31, 40, 49];
        cube.C = C.map((x, i) => centers.includes(i) ? solved.C[i] : map[x]);
        return cube.hyperParity(P)[1];
    } catch (err) {
        return null;
    }
}

// ===== CO-first: EO を使わず、好きな軸にコーナーだけの DR(cDR)を作り、コーナーの向きを崩さない手で DR へ =====
//  cDR   : c 軸の色のコーナーステッカーが、どこか1組の向かい合う面 P にそろう(センターは無視)。
//  cDR→DR: half turn、P 軸の quarter turn、他の2軸の quarter turn の組(R L' など。コーナーは回転するだけ)。
//          組を回すと P が変わる。最後は c 軸の本当の DR(センター基準)。
//  NISS : cDR を作る側(normal / inverse)、cDR の後に反対側へ(反対側では「P の色が c の面」の cDR)。
let CO_TW_DIST = null;
function coTwistDist(X) {
    if (CO_TW_DIST) return CO_TW_DIST;
    CO_TW_DIST = {};
    const NT = 2187;
    for (const P of XD_AXES) {
        const d = new Int8Array(NT).fill(-1);
        const q = [X.twT[P]];
        d[X.twT[P]] = 0;
        for (let h=0; h<q.length; h++) {
            for (let mi=0; mi<18; mi++) {
                const t = X.twMove[q[h]*18+mi];
                if (d[t]<0) { d[t] = d[q[h]]+1; q.push(t); }
            }
        }
        CO_TW_DIST[P] = d;
    }
    return CO_TW_DIST;
}
// cDR を保つ手のまとまり(face turn の列)。P = いまコーナーがそろっている軸
function coMacros(P) {
    const mi = m => XD_MOVES.indexOf(m);
    const out = [];
    for (const f of "UDFBRL") out.push([mi(f+"2")]);
    for (const f of [P[0], P[2]]) out.push([mi(f)], [mi(f+"'")]);
    for (const Q of XD_AXES) {
        if (Q==P) continue;
        for (const a of ["", "'"]) for (const b of ["", "'"]) out.push([mi(Q[0]+a), mi(Q[2]+b)]);
    }
    return out;
}

let CO_FE_DIST = null;
function coFeDist(X) {
    if (CO_FE_DIST) return CO_FE_DIST;
    const N = 3*495;
    const d = new Int8Array(N).fill(-1);
    const q = [];
    XD_AXES.forEach((P, ti) => { d[ti*495+X.cbT[P]] = 0; q.push(ti*495+X.cbT[P]); });
    for (let h=0; h<q.length; h++) {
        const s = q[h], ti = s/495|0, cb = s%495, P = XD_AXES[ti];
        for (const mac of coMacros(P)) {
            let t = X.twT[P], b = cb;
            for (const m of mac) { t = X.twMove[t*18+m]; b = X.cbMove[b*18+m]; }
            const tj = XD_AXES.findIndex(a => t==X.twT[a]);
            const k = tj*495+b;
            if (d[k]<0) { d[k] = d[s]+mac.length; q.push(k); }
        }
    }
    // まとまりの長さが 1 と 2 なので BFS の順は手数順と少しずれる。下限として使うので、緩めておく。
    for (let i=0; i<N; i++) if (d[i]>0) d[i] = Math.max(0, d[i]-1);
    CO_FE_DIST = d;
    return d;
}

function searchCOFirst(scramble, opt) {
    const X = xdInit();
    const TD = coTwistDist(X);
    const t0 = Date.now();
    const co = opt.co;
    const sides = co.cdrNiss=="both" ? ["normal", "inverse"] : [co.cdrNiss];
    const twP = tw => XD_AXES.find(P => tw==X.twT[P]);

    // ---- cDR
    const starts = [];
    for (let L=0; L<=co.cdrDepth && starts.length<co.maxCDR; L++) {
        for (const side of sides) {
            const C0 = xdSideCube(side, scramble, [], []).C;
            for (const c of XD_AXES) {
                const tw0 = X.readTw(C0, c);
                const path = [];
                const dfs = (depth, tw, lastFace) => {
                    if (starts.length>=co.maxCDR) return;
                    const P = twP(tw);
                    if (depth==L) {
                        if (!P) return;
                        if (L>0) {
                            const m = path[path.length-1];
                            // 最後の手は P 軸以外の quarter turn(そうでなければ1手前で cDR)
                            if (m[1]=="2" || XD_FACE_AXIS[m[0]]==P) return;
                        }
                        starts.push({side, c, P, moves: [...path]});
                        return;
                    }
                    if (P) return;          // 途中で cDR になったものは、その長さで数える
                    let h = 99;
                    for (const Q of XD_AXES) h = Math.min(h, TD[Q][tw]);
                    if (depth+h>L) return;
                    for (let mi=0; mi<18; mi++) {
                        if (!xdAllowed(mi, lastFace)) continue;
                        path.push(XD_MOVES[mi]);
                        dfs(depth+1, X.twMove[tw*18+mi], mi/3|0);
                        path.pop();
                    }
                };
                dfs(0, tw0, -1);
            }
        }
    }

    // ---- cDR → DR-fe → DR(スライス修正。non-EDH と同じ)
    //  コーナーの向きを崩さない手だけでは、スライスエッジの位置(コーナーの層との関係)が変わらないので
    //  DR-fe にはほぼ行けない。そのため cDR → DR-fe は任意の手で探す(途中でコーナーが崩れてもよく、
    //  DR-fe の時点でまたそろう)。DR-fe: c2 色のコーナーが P 面、c2 色を持たないエッジ4本が P の中層。
    //  合計の手数 T を1手ずつ増やし、すべての cDR についてちょうど T 手で DR-fe になるものを探す。
    const results = [];
    const variants = [];
    const hOf = (tw, cb) => Math.min(X.prTw["U/D"][tw*X.NC+cb], X.prTw["F/B"][tw*X.NC+cb], X.prTw["R/L"][tw*X.NC+cb]);
    for (const st of starts) {
        const other = st.side=="normal" ? "inverse" : "normal";
        const vs = [{sd: st.side, mine: [...st.moves], oth: [], c2: st.c}];
        if (co.switchNiss) vs.push({sd: other, mine: [], oth: [...st.moves], c2: st.P});
        for (const v of vs) {
            const C = xdSideCube(v.sd, scramble, v.mine, v.oth).C;
            const tw = X.readTw(C, v.c2), cb = X.readCb(C, v.c2);
            const lastFace0 = v.mine.length>0 ? XD_MOVES.indexOf(v.mine[v.mine.length-1])/3|0 : -1;
            variants.push({st, ...v, C, tw, cb, lastFace0, h0: hOf(tw, cb), found: 0});
        }
    }
    const feStates = [];
    let timedOut = false;
    for (let T=0; T<=co.feDepth && feStates.length<co.maxFe && !timedOut; T++) {
        for (const v of variants) {
            if (feStates.length>=co.maxFe) break;
            if (Date.now()-t0>co.timeLimit*0.5) { timedOut = true; break; }
            const D = T-v.st.moves.length;
            if (D<v.h0 || v.found>=co.perCDR) continue;
            const path = [];
            const dfs = (depth, tw, cb, lastFace) => {
                if (v.found>=co.perCDR) return;
                const P = XD_AXES.find(a => tw==X.twT[a] && cb==X.cbT[a]);
                if (P) {
                    if (depth==D) {
                        feStates.push({v, moves: [...path], P});
                        v.found++;
                    }
                    return;                 // 途中で DR-fe になったものは、その長さで数える
                }
                if (depth>=D || depth+hOf(tw, cb)>D) return;
                for (let mi=0; mi<18; mi++) {
                    if (!xdAllowed(mi, lastFace)) continue;
                    path.push(XD_MOVES[mi]);
                    dfs(depth+1, X.twMove[tw*18+mi], X.cbMove[cb*18+mi], mi/3|0);
                    path.pop();
                    if (v.found>=co.perCDR) break;
                }
            };
            dfs(0, v.tw, v.cb, v.lastFace0);
        }
    }
    // スライス修正(DR-fe の側。DR-Xs 後の NISS が有効なら反対側も)
    for (const fs of feStates) {
        if (Date.now()-t0>co.timeLimit) { timedOut = true; break; }
        const {v, moves, P} = fs;
        const st = v.st;
        const c2 = v.c2;
        const base = st.moves.length+moves.length;
        const C = applyPath(v.C, moves);
        const fe = X.countFE(C, c2, P);
        const lf = moves.length>0 ? XD_MOVES.indexOf(moves[moves.length-1])/3|0 : v.lastFace0;
        const limit = Math.min(opt.fixMaxDepth, opt.drMaxDepth-base);
        const isDR = (() => { const cc = new Cube(); cc.C = [...C]; return cc.drBadCorner(c2)==0 && cc.drBadEdge(c2)==0; })();
        const fixes = isDR ? [{fix: [], side: v.sd, axis: c2}]
            : xdFix(X, C, c2, lf, limit, null, 1).map(f => ({fix: f, side: v.sd, axis: c2}));
        if (opt.fixSwitch && !isDR) {
            const oth = v.sd=="normal" ? "inverse" : "normal";
            const oc = xdSideCube(oth, scramble, v.oth, [...v.mine, ...moves]);
            const lf2 = v.oth.length>0 ? XD_MOVES.indexOf(v.oth[v.oth.length-1])/3|0 : -1;
            for (const x of xdFixSwitched(X, oc.C, P, c2, lf2, limit)) fixes.push({fix: x.fix, side: oth, axis: x.axis});
        }
        for (const f of fixes) {
            results.push({
                cofirst: true, kind: "cofirst", seoId: "co"+starts.indexOf(st),
                side: st.side, xsSide: v.sd, fixSide: f.side, drAxis: f.axis,
                c: c2, P, cdrC: st.c, cdrP: st.P, e: XD_AXES.find(a => a!=f.axis), mis: false,
                fe, xs: xdPairCount(f.fix),
                seo: st.moves, pre: [], fromEO: false, rzpMoves: [], rzpDRM: null, trigger: null,
                xsMoves: moves, fix: f.fix, total: base+f.fix.length,
            });
        }
    }
    results.timedOut = timedOut;
    results.sort((a, b) => a.total-b.total);
    results.coStarts = starts.length;
    return results;
}
function applyPath(C, path) {
    const c = new Cube();
    c.C = [...C];
    for (const m of path) c.move(m);
    return c.C;
}

// CO-first の cDR の時点の DR case
function xdRouteCdrCase(scramble, r) {
    const cube = xdSideCube(r.side, scramble, r.seo, []);
    return xdCornerCase(cube.C, r.cdrC, r.cdrP);
}
// ルート(r)の DR-Xs の時点の DR case
function xdRouteXsCase(scramble, r) {
    const xsSide = r.xsSide || r.side;
    const N = [], I = [...r.pre];
    const add = (sd, ms) => (sd=="normal" ? N : I).push(...ms);
    add(r.side, [...r.seo, ...(r.rzpMoves || [])]);
    add(xsSide, r.xsMoves);
    const cube = xdSideCube(xsSide, scramble, xsSide=="normal" ? N : I, xsSide=="normal" ? I : N);
    return xdCornerCase(cube.C, r.c, r.P);
}

// sd の側の盤面: 反対側の手(other)を先に逆順で、スクランブル(inverse は逆)、この側の手(mine)
function xdSideCube(sd, scramble, mine, other) {
    const c = new Cube();
    for (const m of reverse(other)) c.move(m);
    for (const m of (sd=="normal" ? scramble : reverse(scramble))) c.move(m);
    for (const m of mine) c.move(m);
    return c;
}

function xdRouteArrays(r, withFix) {
    const a = [...r.seo, ...(r.rzpMoves || [])];
    const b = [...r.xsMoves, ...(r.htrMoves || []), ...(withFix ? r.fix : [])];
    const xsSide = r.xsSide || r.side;
    if (xsSide==r.side) {
        const all = [...a, ...b];
        return r.side=="normal" ? {normal: all, inverse: [...r.pre]} : {normal: [], inverse: all};
    }
    return r.side=="normal" ? {normal: a, inverse: [...r.pre, ...b]} : {normal: b, inverse: a};
}

function searchLateFix(scramble, results, opt) {
    const X = xdInit();
    const LP = latePrune();
    const out = [];
    const seen = new Set();
    const t0 = Date.now();
    let count = 0;
    // 種類ごとに短い順で交互に取り出す(1種類だけで上限を使い切らないように)
    const byKind = {};
    for (const r of results) (byKind[r.kind] = byKind[r.kind] || []).push(r);
    const order = [];
    const lists = Object.values(byKind);
    for (let i=0; lists.some(l => i<l.length); i++) {
        for (const l of lists) if (i<l.length) order.push(l[i]);
    }
    for (const r of order) {
        if (r.fix.length==0) continue;               // もう DR になっているものは対象外
        if (r.fixSide && r.fixSide!=(r.xsSide || r.side)) continue;   // DR-Xs の後に NISS したものは対象外
        const key = r.side+"|"+(r.xsSide||r.side)+"|"+r.pre.join(" ")+"|"+r.seo.join(" ")+"|"+(r.rzpMoves||[]).join(" ")+"|"+r.xsMoves.join(" ");
        if (seen.has(key)) continue;
        seen.add(key);
        if (++count>opt.lateStates || Date.now()-t0>opt.timeLimit) break;
        const arr = xdRouteArrays(r, false);
        const xsSide = r.xsSide || r.side;
        // DR-Xs の側の盤面(元の向き)
        const seq = xsSide=="normal"
            ? [...reverse(arr.inverse), ...scramble, ...arr.normal]
            : [...reverse(arr.normal), ...reverse(scramble), ...arr.inverse];
        const P = r.P, c = r.c;
        // P を U/D に向けた座標、色も c を U/D に(どちらも回転なので鏡像にならない)
        const fc = new Cube();
        for (const m of seq) fc.move(XD_FIX[P][m[0]]+m.substr(1));
        // 置き換えた座標での色 → 元の色 → c を U/D にする色
        fc.C = fc.C.map(col => XD_FIX[c][XD_UNFIX[P][col]]);
        let c0, e0;
        try { c0 = new Cube2(fc).C; } catch (err) { continue; }
        e0 = readE1Unordered(fc);
        if (!(c0>=0) || !(e0>=0)) continue;
        const own = xsSide=="normal" ? arr.normal : arr.inverse;
        const lastF = own.length>0 ? XD_FIX[P][own[own.length-1][0]] : "";
        const sols = [];
        const path = [];
        const dfs = (cc, ee, depth, maxD, lf) => {
            if (LP.goal.has(cc*40320+ee)) {
                if (depth==maxD) sols.push([...path]);
                return;
            }
            if (depth+Math.max(LP.dc[cc], LP.de[ee])>maxD) return;
            for (let mi=0; mi<FIN_MOVES.length && sols.length<opt.latePerState; mi++) {
                const m = FIN_MOVES[mi];
                if (m[0]==lf) continue;
                if ((m[0]=="U" && lf=="D") || (m[0]=="F" && lf=="B") || (m[0]=="R" && lf=="L")) continue;
                path.push(m);
                dfs(FIN_CT[mi][cc], FIN_E1T[mi][ee], depth+1, maxD, m[0]);
                path.pop();
            }
        };
        // 最短の手数と +1 手まで
        let firstD = -1;
        for (let d=1; d<=opt.lateHtrDepth; d++) {
            if (firstD>=0 && d>firstD+1) break;
            dfs(c0, e0, 0, d, lastF);
            if (firstD<0 && sols.length>0) firstD = d;
            if (Date.now()-t0>opt.timeLimit) break;
        }
        for (const fixedH of sols) {
            const H = fixedH.map(m => XD_UNFIX[P][m[0]]+m.substr(1));
            // HTR の後の盤面からスライス修正で DR へ
            const z = new Cube();
            for (const m of seq) z.move(m);
            for (const m of H) z.move(m);
            // スライス修正: DR で、しかもコーナーもエッジも HTR(スライスのずれは無視)になる手順
            const iU = FIN_MOVES.indexOf("U"), iD = FIN_MOVES.indexOf("D'");
            const isHTRAfter = f2 => {
                const w = new Cube();
                for (const m of [...seq, ...H, ...f2]) w.move(XD_FIX[c][m[0]]+m.substr(1));
                let cw;
                try { cw = new Cube2(w); } catch (err) { return false; }
                if (!(cw.C>=0) || !(cw.E1>=0)) return false;
                return postDRTable.has(cw.C*40320+cw.E1) ||
                    postDRTable.has(FIN_CT[iD][FIN_CT[iU][cw.C]]*40320+FIN_E1T[iD][FIN_E1T[iU][cw.E1]]);
            };
            const fixes = xdFix(X, z.C, c, XD_FACES.indexOf(H[H.length-1][0]), opt.lateFixDepth, isHTRAfter, 1);
            for (const f2 of fixes) {
                if (xdPairCount(f2)==0) continue;    // スライスを使わないなら普通の DR
                out.push({...r, htrMoves: H, fix: f2, late: true,
                    total: r.total-r.fix.length+H.length+f2.length});
                break;
            }
        }
    }
    out.sort((a, b) => a.total-b.total);
    return out;
}

// ルート(r)から DR を組み立てる。段ごとに、その段を行う側(normal / inverse)へ手を振り分ける。
function xdBuildDR(scramble, r) {
    const drAxis = r.drAxis || r.c;
    const dummyAxis = r.e!=drAxis ? r.e : XD_AXES.find(a => a!=drAxis);
    const eo = new EO(scramble, dummyAxis, [], []);
    const rzp = new RZP(scramble, eo, drAxis, [], [], true);
    const xsSide = r.xsSide || r.side, fixSide = r.fixSide || xsSide;
    const N = [], I = [...r.pre];
    const add = (sd, ms) => (sd=="normal" ? N : I).push(...ms);
    add(r.side, [...r.seo, ...(r.rzpMoves || [])]);
    add(xsSide, r.xsMoves);
    add(fixSide, [...(r.htrMoves || []), ...r.fix]);
    return new DR(scramble, rzp, N, I);
}

const FIN_FIX_AXIS = {
    "U/D": {"F": "F", "B": "B", "R": "R", "L": "L", "U": "U", "D": "D"},
    "F/B": {"F": "U", "B": "D", "R": "R", "L": "L", "U": "B", "D": "F"},
    "R/L": {"F": "F", "B": "B", "R": "U", "L": "D", "U": "L", "D": "R"},
};
// DR の盤面(軸を U/D に向けたもの)の finish の手数の下限。表を引くだけ。
function finishHeuristic(cube) {
    let c2;
    try { c2 = new Cube2(cube); } catch (err) { return 0; }
    if (!(c2.C>=0) || !(c2.E1>=0) || !(c2.E2>=0)) return 0;
    let h = finishTable.get(finKey(c2.C, c2.E1, c2.E2));
    if (h===undefined) h = finishTableMax+1;
    const h2 = finishCornerTable[c2.C<<1|FIN_EPARITY[c2.E2]];
    if (h2!=255 && h2>h) h = h2;
    const h3 = finishEdgeTable[c2.E1*24+c2.E2];
    if (h3!=255 && h3>h) h = h3;
    return h;
}

// finish の手数の下限(searchFinish と同じ開始状態に、表の値を使う)
function finishLowerBound(scramble, dr) {
    const fix = {
        "U/D": {"F": "F", "B": "B", "R": "R", "L": "L", "U": "U", "D": "D"},
        "F/B": {"F": "U", "B": "D", "R": "R", "L": "L", "U": "B", "D": "F"},
        "R/L": {"F": "F", "B": "B", "R": "U", "L": "D", "U": "L", "D": "R"},
    }[dr.axis];
    const fx = m => fix[m[0]]+m.substr(1);
    const normal = [...dr.rzp.eo.normal, ...dr.rzp.normal, ...dr.normal].map(fx);
    const inverse = [...dr.rzp.eo.inverse, ...dr.rzp.inverse, ...dr.inverse].map(fx);
    let lb = Infinity;
    for (let revN=0; revN<2; revN++) {
        if (revN==1 && normal.length==0) continue;
        for (let revI=0; revI<2; revI++) {
            if (revI==1 && inverse.length==0) continue;
            const cube = new Cube();
            if (revI) cube.move(inverse[inverse.length-1][0]+"2");
            for (const m of reverse(inverse)) cube.move(m);
            for (const m of scramble) cube.move(fx(m));
            for (const m of normal) cube.move(m);
            if (revN) cube.move(normal[normal.length-1][0]+"2");
            let c2;
            try { c2 = new Cube2(cube); } catch (err) { continue; }
            let h = finishTable.get(finKey(c2.C, c2.E1, c2.E2));
            if (h===undefined) h = finishTableMax+1;
            const h2 = finishCornerTable[c2.C<<1|FIN_EPARITY[c2.E2]];
            if (h2!=255 && h2>h) h = h2;
            const h3 = finishEdgeTable[c2.E1*24+c2.E2];
            if (h3!=255 && h3>h) h = h3;
            lb = Math.min(lb, h+revN+revI);
        }
    }
    return lb;
}

// スライス修正(DR)を、最短から maxD 手まで(最短で止めずに)集める
function xdFixRange(X, C, c, lastFace0, minD, maxD, maxSols) {
    const tw0 = X.readTw(C, c), cb0 = X.readCb(C, c);
    const ea = X.drEOAxis[c];
    const w0 = X.readW(C, ea);
    const goal = X.wAllGood[ea];
    const sols = [];
    const path = [];
    const dfs = (depth, d, tw, cb, w, lastFace) => {
        if (tw==X.twT[c] && cb==X.cbT[c] && w==goal) {
            if (depth==d) {
                const cc = new Cube();
                cc.C = [...C];
                for (const m of path) cc.move(m);
                if (cc.drBadCorner(c)==0 && cc.drBadEdge(c)==0) sols.push([...path]);
            }
            return;
        }
        if (depth==d) return;
        const h = Math.max(X.prTw[c][tw*X.NC+cb], X.prEO[c][w*X.NC+cb]);
        if (depth+h>d) return;
        for (let mi=0; mi<18 && sols.length<maxSols; mi++) {
            if (!xdAllowed(mi, lastFace)) continue;
            path.push(XD_MOVES[mi]);
            dfs(depth+1, d, X.twMove[tw*18+mi], X.cbMove[cb*18+mi], X.wMove[w*18+mi], mi/3|0);
            path.pop();
        }
    };
    // 同じ長さの変化(R L / R L' など)だけで上限に達しないよう、長さごとに maxSols 件まで
    const all = [];
    for (let d=Math.max(1, minD); d<=maxD; d++) {
        sols.length = 0;
        dfs(0, d, tw0, cb0, w0, lastFace0);
        all.push(...sols);
    }
    return all;
}

// 見つかったルートを DR として組み立て、finish まで探して送る。
//  種類ごとに「解の手数」の短いものを Max number 件まで選ぶ。
//  DR の手数 + finish の下限 の小さい順に調べ、上位に入れないものは finish を探さない(枝刈り)。
let XDR_TIES_CUT = false;     // 最短と同じ手数の解を、時間内に調べ切れなかった
function postXDR(scramble, results, opt, seos = [], partials = []) {
    // ツリーの根(sEO)と、DR まで届かなかった DR-Xs を先に送る
    for (const s of seos) post({type: "xdr_seo", seo: s});
    if (!moveFilterActive(opt.moveFilter)) {
        partials.forEach((p, i) => post({type: "xdr_partial", route: {...p, id: "p"+(i+1), xsSide: p.xsSide || p.side, xsCase: xdRouteXsCase(scramble, p), rzpReal: xdRealDRM(scramble, p)}}));
    }
    flushPost();
    XDR_TIES_CUT = false;
    const t0 = Date.now();
    const cap = opt.maxNumber;
    const SLACK = 1;     // DR と finish の継ぎ目の打ち消しで減る分(実測では 0〜1 手)
    const groups = new Map();
    const groupOf = r => {
        const k = r.kind+(r.late ? ":late" : "");
        if (!groups.has(k)) groups.set(k, {items: [], list: []});
        return groups.get(k);
    };
    const seenSol = new Set();
    const kthOf = g => g.list.length>=cap ? g.list[g.list.length-1].num : Infinity;
    // 全種類を通した最短。これと同じ手数の解は、件数の上限(cap)を超えてもすべて残す
    let bestAll = Infinity;
    const maxOk = g => Math.max(kthOf(g)-1, g.list.length>=cap ? bestAll : Infinity);
    const trim = g => { while (g.list.length>cap && g.list[g.list.length-1].num>bestAll) g.list.pop(); };
    // finish を付けて上位の一覧に入れる(入らなければ false)
    const offer = (g, r, dr, finish) => {
        const brk = HTR_BREAKING;
        HTR_BREAKING = false;
        try {
            finish.stages = analyzeFinish(scramble, dr, finish.normal);
        } finally {
            HTR_BREAKING = brk;
        }
        const fn = finish.normal;
        finish.stages.cancelFirst = fn.length>0 && fn[0][0]==dr.lastMove()[0];
        finish.stages.cancelLast = fn.length>0 && fn[fn.length-1][0]==dr.firstMove()[0];
        if (!passMoveFilter(finish, dr, opt.moveFilter)) return false;
        const num = routeMoveTotals(finish, dr).fin;
        if (num>maxOk(g)) return false;
        const x = finish.stages.deep || finish.stages.breaking || finish.stages.lsx;
        const sol = x && x.solution ? x.solution.join(" ") : "";
        if (sol && seenSol.has(sol)) return false;     // 同じ解は1つだけ
        if (sol) seenSol.add(sol);
        g.list.push({r, dr, finish, num});
        if (num<bestAll) bestAll = num;
        g.list.sort((a, b) => a.num-b.num || a.r.total-b.r.total);
        trim(g);
        return true;
    };
    const makeDR = r => {
        let dr;
        try { dr = xdBuildDR(scramble, r); } catch (err) { return null; }
        if (opt.drCases && !opt.drCases.includes(dr.htrSubset)) return null;
        // スライス修正を後に回すパターンは、修正後に HTR(0c0)になっているものだけ
        if (r.late && dr.htrSubset!="0c0") return null;
        return dr;
    };

    // ---- 段階 A: 見つかった(最短のスライス修正の)ルート。
    //  解の手数の上限 K を1手ずつ上げ、finish を K に収まる深さまでだけ探す(浅い探索は速い)。
    //  種類ごとに DR の短い順で opt.postCands 件までを候補にする
    {
        const cnt = {};
        for (const r of results) {      // results は DR の手数の短い順
            const k = r.kind+(r.late ? ":late" : "");
            if ((cnt[k] || 0)>=opt.postCands) continue;
            const dr = makeDR(r);
            if (!dr) continue;
            cnt[k] = (cnt[k] || 0)+1;
            groupOf(r).items.push({r, dr, key: r.total+finishLowerBound(scramble, dr), done: false});
        }
    }
    // 種類ごとに時間を分けて(件数の少ない種類から)、それぞれ K を上げていく
    const tA = t0+opt.postTimeLimit*0.6;
    const glist = [...groups.values()].sort((a, b) => a.items.length-b.items.length);
    glist.forEach((g, gi) => {
        g.items.sort((a, b) => a.key-b.key || a.r.total-b.r.total);
        if (g.items.length==0) return;
        const gEnd = Date.now()+Math.max(0, tA-Date.now())/(glist.length-gi);
        let K = g.items[0].key-SLACK;
        while (Date.now()<gEnd && K<=60) {
            if (g.list.length>=cap && maxOk(g)<K) break;       // 上位が確定(最短と同じ手数のものは全部調べる)
            let any = false;
            for (const it of g.items) {
                if (it.done) continue;
                if (it.key-SLACK>K) break;
                any = true;
                // 上位に入る見込みのある深さまで: finish ≤ min(K, kth−1) − DR + SLACK
                const limit = Math.min(opt.finishMaxDepth, Math.min(K, maxOk(g))-it.r.total+SLACK);
                if (limit<0) { it.done = true; continue; }
                const finish = searchFinish(scramble, it.dr, limit);
                if (finish) {
                    it.done = true;
                    offer(g, it.r, it.dr, finish);
                } else if (limit>=opt.finishMaxDepth) {
                    it.done = true;
                    it.noFinish = true;
                } else {
                    it.key = Math.max(it.key, it.r.total+limit+1);
                }
                if (Date.now()>=gEnd) break;
            }
            g.items.sort((a, b) => a.key-b.key || a.r.total-b.r.total);
            if (!any && g.items.every(it => it.done)) break;
            K++;
        }
    });
    for (const g of groups.values()) if (g.items.some(it => !it.done && it.key-SLACK<=bestAll)) XDR_TIES_CUT = true;
    // finish が Finish max depth 以内にない DR も、枠が余っていれば出す(EDH と同じく「> N」)
    if (!moveFilterActive(opt.moveFilter)) {
        for (const g of groups.values()) {
            for (const it of g.items) {
                if (g.list.length>=cap) break;
                if (it.noFinish) g.list.push({r: it.r, dr: it.dr, finish: null, num: 999});
            }
        }
    }

    // ---- 段階 B: DR-Xs の短いものから、最短より長いスライス修正(+altExtra 手まで)も試す。
    //  最短の修正が良い DR になるとは限らない(例: 7手の修正より 9手の修正の方が finish が短い)。
    if (opt.altExtra>0) {
        const X = xdInit();
        const leaves = new Map();
        for (const r of results) {
            if (r.late || r.cofirst || r.fix.length==0) continue;
            const xsSide = r.xsSide || r.side, fixSide = r.fixSide || xsSide;
            const key = [r.side, xsSide, fixSide, r.drAxis || r.c, r.pre.join(" "), r.seo.join(" "), (r.rzpMoves || []).join(" "), r.xsMoves.join(" ")].join("|");
            const base = r.total-r.fix.length;
            if (!leaves.has(key) || leaves.get(key).r.fix.length>r.fix.length) leaves.set(key, {r, base});
        }
        const order = [...leaves.values()].sort((a, b) => a.base-b.base || a.r.fix.length-b.r.fix.length);
        // 1周目: いまの最短と同じか、より短くなるものだけを全部の DR-Xs で調べる(最短の解をもれなく並べるため)。
        // 2周目: 残りの時間で、種類ごとの上位に入るものを調べる。
        const tB = Math.max(t0+opt.postTimeLimit, Date.now())+(opt.tieTime===undefined ? 5000 : opt.tieTime);
        const tEnd = pass => pass==1 ? tB : Math.min(tB, t0+opt.postTimeLimit+1000);
        const fixCache = new Map();
        for (const pass of [1, 2]) for (const leaf of order) {
            const {r, base} = leaf;
            if (Date.now()>tEnd(pass)) { if (pass==1) XDR_TIES_CUT = true; break; }
            const xsSide = r.xsSide || r.side, fixSide = r.fixSide || xsSide;
            const drAxis = r.drAxis || r.c;
            const N = [], I = [...r.pre];
            const add = (sd, ms) => (sd=="normal" ? N : I).push(...ms);
            add(r.side, [...r.seo, ...(r.rzpMoves || [])]);
            add(xsSide, r.xsMoves);
            const mine = fixSide=="normal" ? N : I, other = fixSide=="normal" ? I : N;
            const cube = xdSideCube(fixSide, scramble, mine, other);
            const maxD = Math.min(r.fix.length+opt.altExtra, opt.drMaxDepth-base);
            const lf = mine.length>0 ? XD_FACES.indexOf(mine[mine.length-1][0]) : -1;
            const Cs = (fixSide==xsSide && xsSide==r.side && drAxis==r.c)
                ? xdSideCube(r.side, scramble, [], r.side=="normal" ? r.pre : []) : null;
            // 修正後の DR の finish の下限(表を引くだけ)で並べ、見込みのあるものから調べる。
            //  inverse 側の DR でも finish の手数は同じ(逆手順)なので、修正する側の盤面で測る。
            let fixes = fixCache.get(leaf);
            if (!fixes) {
            const fx = m => FIN_FIX_AXIS[drAxis][m[0]]+m.substr(1);
            const baseF = new Cube();
            for (const m of reverse(other)) baseF.move(fx(m));
            for (const m of (fixSide=="normal" ? scramble : reverse(scramble))) baseF.move(fx(m));
            for (const m of mine) baseF.move(fx(m));
            fixes = xdFixRange(X, cube.C, drAxis, lf, r.fix.length, maxD, opt.altPerLeaf).map(fix => {
                const c = new Cube();
                c.C = [...baseF.C];
                for (const m of fix) c.move(fx(m));
                return {fix, score: base+fix.length+finishHeuristic(c)};
            });
            fixes.sort((a, b) => a.score-b.score || a.fix.length-b.fix.length);
            fixes = fixes.filter(f => f.score-SLACK-2<=bestAll+8).slice(0, 400);
            fixCache.set(leaf, fixes);
            }
            for (const fo of fixes) {
                const {fix, score} = fo;
                if (Date.now()>tEnd(pass)) { if (pass==1) XDR_TIES_CUT = true; break; }
                if (fix.join(" ")==r.fix.join(" ")) continue;
                const xs = xdPairCount(fix);
                const kind = r.fe==8 && xs==2 ? "pseudo" : (r.e==drAxis ? "wrong" : (xs==0 ? "eofree" : "fe"));
                if (!opt.types[kind]) continue;
                const r2 = {...r, fix, xs, kind, total: base+fix.length, alt: true};
                const g = groupOf(r2);
                const ok = pass==1 ? bestAll : maxOk(g);
                if (score-SLACK-2>ok) { if (pass==1) break; continue; }     // score の小さい順
                if (fo.done>=ok) continue;                                  // もう ok 手まで調べた
                fo.done = ok;     // 下限から見て上位に入らない(開始の半回転の合流の分も余裕をみる)
                const limit = Math.min(opt.finishMaxDepth, ok-r2.total+SLACK);
                if (limit<0) continue;
                // EDH で見つかる形(EO を保つ手だけで DR)は除く
                if (Cs && xdEDHFindable(X, Cs.C, [...r.seo, ...(r.rzpMoves || []), ...r.xsMoves, ...fix], r.c, opt.edhEOMaxDepth-r.pre.length)) continue;
                const dr = makeDR(r2);
                if (!dr) continue;
                const finish = searchFinish(scramble, dr, limit);
                if (finish) offer(g, r2, dr, finish);
            }
        }
    }
    // HTR breaking は上位に残ったものだけ調べる(探索の時間の上限の中で数を減らさないように)
    if (HTR_BREAKING) {
        for (const g of groups.values()) {
            for (const it of g.list) {
                if (!it.finish || !it.finish.stages) continue;
                const st = it.finish.stages;
                try {
                    st.breaking = htrBreaking(scramble, it.dr, it.finish.normal, routeMoveTotals(it.finish, it.dr).fin);
                } catch (err) {
                    st.breaking = null;
                }
                if (st.breaking) it.num = routeMoveTotals(it.finish, it.dr).fin;
            }
            g.list.sort((a, b) => a.num-b.num || a.r.total-b.r.total);
        }
    }
    // インサート探索(Double Slice)も、上位に残ったものだけ
    if (opt.deepBudget>0) {
        const deadline = Date.now()+opt.deepBudget;
        const its = [...groups.values()].flatMap(g => g.list).filter(it => it.finish && it.finish.stages).sort((a, b) => a.num-b.num);
        for (const nodes of [5000, 60000]) {
            for (const it of its) {
                if (Date.now()>=deadline) break;
                DEEP_NODES = nodes;
                const st = it.finish.stages, old = st.deep;
                try {
                    const r = deepSearch(scramble, it.dr, routeMoveTotals(it.finish, it.dr).fin, deadline);
                    if (r) st.deep = r;
                    if (r && !passMoveFilter(it.finish, it.dr, opt.moveFilter)) st.deep = old;
                } catch (err) {
                    st.deep = old;
                }
                it.num = routeMoveTotals(it.finish, it.dr).fin;
            }
        }
        for (const g of groups.values()) g.list.sort((a, b) => a.num-b.num || a.r.total-b.r.total);
    }
    // 後の探索で最短が縮んだら、それに合わせて上限を超えた分を外す
    for (const g of groups.values()) for (const it of g.list) if (it.num<bestAll) bestAll = it.num;
    for (const g of groups.values()) trim(g);
    const top = {};
    for (const [k, g] of groups) top[k] = g.list;

    // 送る(解の短い順)
    const chosen = Object.values(top).flat().sort((a, b) => a.num-b.num || a.r.total-b.r.total);
    let posted = 0;
    for (const {r, dr, finish} of chosen) {
        posted++;
        const route = {
            id: "x"+posted, seoId: r.seoId,
            side: r.side, c: r.c, e: r.e, mis: r.mis, kind: r.kind, P: r.P, fe: r.fe, xs: r.xs,
            seo: r.seo, pre: r.pre, fromEO: r.fromEO, xsMoves: r.xsMoves, fix: r.fix, total: r.total,
            rzpMoves: r.rzpMoves, rzpDRM: r.rzpDRM, trigger: r.trigger, xsSide: r.xsSide || r.side,
            fixSide: r.fixSide || r.xsSide || r.side,
            htrMoves: r.htrMoves || [], late: !!r.late,
            xsCase: xdRouteXsCase(scramble, r),
            rzpReal: xdRealDRM(scramble, r),
            cofirst: !!r.cofirst, cdrC: r.cdrC, cdrP: r.cdrP, drAxis: r.drAxis || r.c,
            cdrCase: r.cofirst ? xdRouteCdrCase(scramble, r) : null,
        };
        post({type: "xdr", route, dr, finish: finish || null});
    }
    return posted;
}

onmessage = e => {
    const data = e.data;
    if (data.ProbSetting) {
        probSetting = data.ProbSetting;
    }
    onlyXDR = !!data.OnlyXDR;
    HTR_BREAKING = !!data.HTRBreaking;
    const deepBudget = +data.DeepBudget || 0;
    deepList = deepBudget>0 && !onlyXDR ? [] : null;

    const eos = searchEO(data.scramble, data.EOMaxDepth, data.EONiss, data.EOMaxNumber);
    if (!onlyXDR) {
        try { post({type: "eo_equiv", equiv: eoEquivalence(eos)}); } catch (err) {}
    }
    let rzps = [];
    if (onlyXDR) {
        // EDH は別のワーカーが探す
    } else if (data.RZPUse) {
        rzps = searchRZP(data.scramble, eos, data.RZPMaxDepth, data.RZPNiss, data.RZPMaxNumber, data.SpecialRZPTypes, data.ProbFilter);
    } else {
        // searchDR はRZPが完了していることに依存していない。
        rzps = [];
        for (let eo of eos) {
            for (let axis of ["U/D", "F/B", "R/L"]) {
                if (axis!=eo.axis) {
                    const rzp = new RZP(data.scramble, eo, axis, [], [], true);
                    if (applyProbFilter(rzp, data.ProbFilter)) {
                        rzps.push(rzp);
                    }
                }
            }
        }
    }
    if (!onlyXDR) searchDR(data.scramble, rzps, data.DRMaxDepth, data.DRNiss, data.DRMaxNumber, data.finishMaxDepth, data.RestrictTriggerForm, data.DRCases, data.MoveFilter);

    // EO → AR → DR
    if (data.ARUse && !onlyXDR) {
        const ars = searchAR(data.scramble, eos, data.ARMaxDepth, data.ARNiss, data.ARMaxNumber, data.DRMaxDepth);
        searchARDR(data.scramble, ars, data.DRMaxDepth, data.DRMaxNumber, data.finishMaxDepth, data.DRCases, data.MoveFilter, 2);
    }

    // Double Slice などのインサート探索
    if (deepList && deepList.length>0) {
        post({type: "deep_start"});
        flushPost();
        const r = deepRun(data.scramble, deepList, deepBudget, data.MoveFilter);
        post({type: "deep_end", ...r});
        deepList = null;
    }

    // DR-fe / wrong-axis / pseudo DR (EDH 以外のルート)
    if (data.XDR && data.XDR.use) {
        post({type: "xdr_start"});
        flushPost();
        const opt = {
            ...data.XDR,
            seoMaxNumber: data.XDR.seoMaxNumber || 400,
            switchStarts: 60,
            switchPerStart: 12,
            lateStates: 80,
            latePerState: 12,
            lateHtrDepth: 10,
            lateFixDepth: 6,
            fixMaxDepth: 8,
            partialPerSEO: 3,
            altExtra: 2,            // スライス修正を最短 +2 手まで
            altPerLeaf: 5000,       // 1つの DR-Xs で、長さごとに試すスライス修正の数
            postTimeLimit: 4000,
            postCands: 1500,        // 種類ごとに finish を調べる候補の数(DR の短い順)
            timeLimit: 15000,
            deepBudget: Math.min(deepBudget, 8000),
            edhEOMaxDepth: data.EOMaxDepth,
            finishMaxDepth: data.finishMaxDepth,
            drCases: data.XDR.drCases || data.DRCases,
        };
        // 失敗しても EDH の結果と終了の通知は必ず返す
        try {
            const results = searchXDR(data.scramble, opt, eos);
            let all = results;
            if (opt.lateFix) {
                const late = searchLateFix(data.scramble, results, opt);
                all = [...results, ...late];
            }
            // CO-first(cDR → DR-fe → DR)
            if (opt.types.cofirst && opt.co) {
                const co = searchCOFirst(data.scramble, opt);
                all = [...all, ...co];
            }
            const posted = postXDR(data.scramble, all, opt, results.seos, results.partials);
            post({type: "xdr_end", found: results.length, posted, timedOut: !!results.timedOut, tiesCut: XDR_TIES_CUT});
        } catch (err) {
            post({type: "xdr_end", found: 0, posted: 0, timedOut: false, error: String(err)});
        }
    }

    flushPost();
    postMessage({
        type: "end",
    });
}