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
    if (TOOL_SILENT) return;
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
// 同じ配列(スクランブル)の逆手順は1回だけ作る
const REVERSE_CACHE = new WeakMap();
function reverseOf(moves) {
    let r = REVERSE_CACHE.get(moves);
    if (!r) REVERSE_CACHE.set(moves, r = reverse(moves));
    return r;
}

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

    // 手 m で動くステッカーだけの一覧 [行き先...], [元...](面の回転は54枚のうち20枚しか動かない)
    static moveDiff = new Map();
    static diffOf(m) {
        let d = Cube.moveDiff.get(m);
        if (!d) {
            const T = Cube.moveTable[m], to = [], from = [];
            for (let i=0; i<54; i++) if (T[i]!=i) { to.push(i); from.push(T[i]); }
            Cube.moveDiff.set(m, d = {to: Uint8Array.from(to), from: Uint8Array.from(from)});
        }
        return d;
    }
    apply(m) {
        const {to, from} = Cube.diffOf(m), C = this.C, tmp = this.tmp, n = to.length;
        for (let i=0; i<n; i++) tmp[i] = C[from[i]];
        for (let i=0; i<n; i++) C[to[i]] = tmp[i];
    }

    move(m) {
        this.apply(m);
        this.history.push(m);
    }

    // 手順 moves を続けて適用する(undo はできない)。スクランブルのように同じ配列を何度も使うものは、
    // まとめた表を1回だけ作って使い回す
    static runCache = new WeakMap();
    run(moves) {
        if (moves.length<=4) {
            for (const m of moves) this.apply(m);
            return this;
        }
        let e = Cube.runCache.get(moves);
        if (!e) Cube.runCache.set(moves, e = {n: 0, len: moves.length, T: null});
        if (++e.n<3 || e.len!=moves.length) {
            for (const m of moves) this.apply(m);
        } else {
            if (!e.T) e.T = Cube.makeTable(moves);
            this.moveTable(e.T);
        }
        return this;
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
        this.apply(reverse(this.history.pop()));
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
    static permIndex = null;     // 並びの先頭7個を8進数で並べた値 → 番号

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

        // 8個の並びの一覧と、先頭7個を8進数で並べた値 → 番号
        const PERM = new Uint8Array(40320*8), PERM_IDX = new Uint16Array(1<<21);
        for (let p=0; p<40320; p++) {
            const P = index2perm8(p);
            let k = 0;
            for (let i=0; i<8; i++) { PERM[p*8+i] = P[i]; if (i<7) k = k<<3|P[i]; }
            PERM_IDX[k] = p;
        }
        Cube2.permIndex = PERM_IDX;
        for (let m1 of "FBRLUD") {
            for (let m2 of ["", "2", "'"]) {
                if (m1!="U" && m1!="D" && m2!="2") {
                    continue;
                }

                const m = m1+m2;
                if ((m1=="U" || m1=="D") && m2!="") {
                    // U2 = U U、U' = U U2(表をつなぐだけ)
                    for (const tbl of [Cube2.cornerTable, Cube2.edge1Table, Cube2.edge2Table]) {
                        const a = tbl[m1], b = m2=="2" ? tbl[m1] : tbl[m1+"2"];
                        tbl[m] = a.map(v => b[v]);
                    }
                    continue;
                }

                // 並び p に手 m を当てた並びの番号。コーナー(T の 0〜7)と U/D 層のエッジ(T の 8〜15)
                const CTm = Cube2.cornerTable[m] = Array(40320), ETm = Cube2.edge1Table[m] = Array(40320);
                const tc = T[m].slice(0, 8), te = T[m].slice(8, 16).map(v => v-8);
                for (let p=0; p<40320; p++) {
                    const o = p*8;
                    let a = 0, b = 0;
                    for (let i=0; i<7; i++) {
                        a = a<<3|PERM[o+tc[i]];
                        b = b<<3|PERM[o+te[i]];
                    }
                    CTm[p] = PERM_IDX[a];
                    ETm[p] = PERM_IDX[b];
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

    constructor(scramble, axis, normal, inverse, lite = false) {
        this.id = ""+EO.id;
        EO.id++;

        this.axis = axis;
        this.normal = [...normal];
        this.inverse = [...inverse];

        this.moves = normal.length+inverse.length;
        if (!lite) this.measure(scramble);
    }
    // 盤面の数値(DRM と bad edge 数の変化)
    measure(scramble) {
        const {axis, normal, inverse} = this;
        const cube = new Cube();
        for (let m of reverse(inverse)) {
            cube.move(m);
        }
        cube.run(scramble);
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
                c.run(scramble);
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

// 12本のエッジの向き(4096通りのうち偶数個の2048通り)から EO までの手数。番号は Cube.extractEOKey と同じ
const EO_MOVES = ["F", "F2", "F'", "B", "B2", "B'", "R", "R2", "R'", "L", "L2", "L'", "U", "U2", "U'", "D", "D2", "D'"];
const eoTable = new Uint8Array(4096).fill(255);
// 手による向きの変化: そろった盤面に手を当てた形(base)と、エッジ1本の反転がどこへ移るか(bit)
const eoStep = axis => EO_MOVES.map(m => {
        const one = i => {
            // エッジ i だけを反転させた盤面(2枚のステッカーを入れ替える)
            //  (番号は extractEOKey と同じく、その軸に向けて見たときの並び)
            const c = new Cube(), R = Cube.rot(Cube.EO_ROT[axis]), [a, b] = Cube.EO_EDGES[i].map(v => R[v]);
            [c.C[a], c.C[b]] = [c.C[b], c.C[a]];
            c.apply(m);
            return c.extractEOKey(axis);
        };
        const base = (() => { const c = new Cube(); c.apply(m); return c.extractEOKey(axis); })();
        return {base, bit: Array.from({length: 12}, (_, i) => one(i)^base)};
    });
// EO_NEXT[軸][手][いまの向き] = 手のあとの向き(軸は F/B, R/L, U/D の順)
const EO_AXES = ["F/B", "R/L", "U/D"];
const EO_NEXT = EO_AXES.map(axis => eoStep(axis).map(({base, bit}) => {
    const T = new Uint16Array(4096);
    for (let k=0; k<4096; k++) {
        let y = base;
        for (let i=0; i<12; i++) if (k>>i&1) y ^= bit[i];
        T[k] = y;
    }
    return T;
}));
{
    const Q = [0];
    eoTable[0] = 0;
    for (let h=0; h<Q.length; h++) for (const T of EO_NEXT[0]) {
        const y = T[Q[h]];
        if (eoTable[y]==255) { eoTable[y] = eoTable[Q[h]]+1; Q.push(y); }
    }
    console.log("EO table constructed:", Q.length);
}

function searchEO(scramble, maxDepth, niss, maxNum) {
    const T54 = {false: Cube.makeTable(scramble), true: Cube.makeTable(reverse(scramble))};
    const NM = EO_MOVES.length;
    const allow = EO_MOVES.map(a => EO_MOVES.map(b => moveFollows(b, a)));
    const isPrime = EO_MOVES.map(m => m[1]=="'"), isPlain = EO_MOVES.map(m => m.length==1);
    const onAxis = EO_AXES.map(a => EO_MOVES.map(m => m[0]==a[0] || m[0]==a[2]));
    const [A, B, C] = EO_NEXT;
    const eos = [];
    const normal = [], inverse = [];

    // a, b, c = 3軸それぞれから見たエッジの向き。0 ならその軸の EO
    function f2(left, a, b, c, prev, rev) {
        if (eos.length>=maxNum) return;
        if (left==0) {
            const first = inverse.length==0 ? -1 : inverse[0], last = normal.length==0 ? -1 : normal[normal.length-1];
            for (let x=0; x<3; x++) {
                if (eos.length>=maxNum) return;
                // 最後の quarter turn の向きは1つに決める(F で EO なら F' でも EO)
                if ((x==0 ? a : x==1 ? b : c)!=0 ||
                    first>=0 && !(onAxis[x][first] && isPrime[first]) || last>=0 && !(onAxis[x][last] && isPlain[last])) continue;
                const N = normal.map(i => EO_MOVES[i]), I = reverse(inverse.map(i => EO_MOVES[i]));
                const eo = !rev ? new EO(scramble, EO_AXES[x], N, I) : new EO(scramble, EO_AXES[x], I, N);
                post({type: "eo", eo});
                eos.push(eo);
            }
            return;
        }
        if (eoTable[a]>left && eoTable[b]>left && eoTable[c]>left) return;
        for (let m=0; m<NM; m++) {
            if (prev>=0 && !allow[prev][m]) continue;
            normal.push(m);
            f2(left-1, A[m][a], B[m][b], C[m][c], m, rev);
            normal.pop();
        }
    }
    // 反対側の手を先に並べ、スクランブル(または逆スクランブル)に続ける
    function f1(left, depthN, rev, cube) {
        if (eos.length>=maxNum) return;
        if (left==0) {
            const c = new Cube(), T = T54[rev], S = cube.C;
            for (let i=0; i<54; i++) c.C[i] = S[T[i]];
            f2(depthN, c.extractEOKey("F/B"), c.extractEOKey("R/L"), c.extractEOKey("U/D"), -1, rev);
            return;
        }
        for (let m=0; m<NM; m++) {
            if (inverse.length>0 && !allow[inverse[inverse.length-1]][m]) continue;
            cube.move(EO_MOVES[m]);
            inverse.push(m);
            f1(left-1, depthN, rev, cube);
            cube.undo();
            inverse.pop();
        }
    }

    for (let depth=0; depth<=maxDepth && eos.length<maxNum; depth++) {
        post({type: "eo_depth", depth});
        for (let depthI=0; depthI<=depth; depthI++) {
            const depthN = depth-depthI;
            if (niss=="never" && depthI>0 || niss=="before" && depthN>0 && depthI>0) continue;
            f1(Math.min(depthN, depthI), Math.max(depthN, depthI), depthN<depthI, new Cube());
        }
    }
    return eos;
}

class RZP {
    static id = 0;

    constructor(scramble, eo, axis, normal, inverse, skip, lite = false) {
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

        if (!lite) this.measure(scramble);
    }
    // 盤面の数値(DRM・ARM・ペアの数)
    measure(scramble) {
        const {eo, axis, normal, inverse} = this;
        // normal側の状態: (inverse側の手を逆にして先に回す) -> スクランブル -> normal側の手
        const sequence = [
            ...reverse(inverse),
            ...reverse(eo.inverse),
            ...scramble,
            ...eo.normal,
            ...normal,
        ];
        const cube = new Cube();
        for (const m of sequence.slice(0, inverse.length+eo.inverse.length)) cube.apply(m);
        cube.run(scramble);
        for (const m of sequence.slice(inverse.length+eo.inverse.length+scramble.length)) cube.apply(m);
        // inverse側の状態: 上の手順全体を逆にしたもの(逆スクランブル + 括弧内の手)
        const cubeInverse = new Cube();
        for (const m of reverse([...eo.normal, ...normal])) cubeInverse.apply(m);
        cubeInverse.run(reverseOf(scramble));
        for (const m of [...eo.inverse, ...inverse]) cubeInverse.apply(m);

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

// RZP として残す DRM(標準 4e4c・2e3c・2e4c と、選んだ Special RZP)
function rzpDRMSet(types) {
    const set = new Set(["0e0c", "4e4c", "2e3c", "2e4c"]);
    for (const t of types) set.add(t.split("_")[0]);
    return set;
}
function searchRZP(scramble, eos, maxDepth, niss, maxNum, specialRZPTypes = [], probFilter = null, lite = false, stepMax = 99) {
    const X = xdCoords(), {NC, twMove, cbMove, readTw, readCb} = X;
    const T54 = {false: Cube.makeTable(scramble), true: Cube.makeTable(reverse(scramble))};
    const okDRM = rzpDRMSet(specialRZPTypes);
    const eoDepth = [];
    for (let d=0; d<=maxDepth; d++) eoDepth[d] = [];
    for (const eo of eos) {
        const d = eo.normal.length+eo.inverse.length;
        if (d<=maxDepth) eoDepth[d].push(eo);
    }
    const axisCands = {"F/B": ["U/D", "R/L"], "R/L": ["F/B", "U/D"], "U/D": ["R/L", "F/B"]};
    // EO 軸ごとの準備。DR 軸の候補2つと、それぞれの「最後の軸」(RZP はこの軸の quarter turn で終わる)
    const frames = {};
    for (const e of XD_AXES) {
        const names = EO_KEEP_MOVES[e], drs = axisCands[e], lasts = drs.map(a => XD_AXES.find(x => x!=a && x!=e));
        const on = (m, a) => m[0]==a[0] || m[0]==a[2];
        frames[e] = {
            names, drs, mi: names.map(m => XD_MOVES.indexOf(m)),
            allow: names.map(a => names.map(b => moveFollows(b, a))),
            end: names.map(m => m.length==1 && lasts.some(a => on(m, a))),
            okLast: lasts.map(a => m => on(m, a) && m.length==1), okFirst: lasts.map(a => m => on(m, a) && m[1]=="'"),
            // DRM: コーナーは番号から、エッジは「DR 軸の中層にない中層エッジ」1本につき2つ
            bc: drs.map(a => xdBadCorners(a)), mask: drs.map(a => XD_SLICE_POS[a].reduce((x, i) => x|1<<i, 0)),
        };
    }
    const rzps = [];
    const normal = [], inverse = [];
    let F = null, eo = null, rev = false;

    function leaf(t0, b0, t1, b1) {
        for (let k=0; k<2 && rzps.length<maxNum; k++) {
            if (inverse.length>0 && !F.okFirst[k](inverse[0]) || normal.length>0 && !F.okLast[k](normal[normal.length-1])) continue;
            const drm = 2*(4-popcount12(X.cbList[k==0 ? b0 : b1]&F.mask[k]))+"e"+F.bc[k][k==0 ? t0 : t1]+"c";
            if (!okDRM.has(drm)) continue;
            const rzp = !rev ? new RZP(scramble, eo, F.drs[k], normal, reverse(inverse), false, lite)
                : new RZP(scramble, eo, F.drs[k], reverse(inverse), normal, false, lite);
            if (lite) {
                if (probFilter) rzp.measure(scramble); else rzp.DRm = drm;
            }
            if (applyProbFilter(rzp, probFilter)) {
                rzps.push(rzp);
                post({type: "rzp", rzp});
            }
        }
    }
    function f2(left, t0, b0, t1, b1, prev) {
        if (rzps.length>=maxNum) return;
        if (left==0) { leaf(t0, b0, t1, b1); return; }
        const {names, mi, allow, end} = F;
        // 最初の手: 前の段の最後の手と同じ面は回さない(その形は始点の half turn で表す)。rev のときは inverse 側の手を見る
        const ban = (rev ? eo.firstMove() : eo.lastMove())[0];
        for (let k=0; k<names.length; k++) {
            if (left==1 && !end[k]) continue;
            if (prev>=0 ? !allow[prev][k] : normal.length>0 ? !moveFollows(names[k], normal[normal.length-1]) : names[k][0]==ban) continue;
            const m = mi[k];
            normal.push(names[k]);
            f2(left-1, twMove[t0*18+m], cbMove[b0*18+m], twMove[t1*18+m], cbMove[b1*18+m], k);
            normal.pop();
        }
    }
    function go(depthN, side) {
        const adjI = rev ? eo.lastMove() : eo.firstMove();       // inverse(先に回す側)がつながる手
        if (inverse.length>0 && inverse[inverse.length-1][0]==adjI[0]) return;
        for (let revI=0; revI<2; revI++) for (let revN=0; revN<2; revN++) {
            if (revI && eo.inverse.length==0 || revN && eo.normal.length==0) continue;
            const mI = revI ? eo.firstMove()[0]+"2" : "", mN = revN ? eo.lastMove()[0]+"2" : "";
            const mi = rev ? mN : mI, mn = rev ? mI : mN;
            // 盤面 = 先に回す側の手 → 前の手の half turn → EO の反対側の逆手順 → スクランブル → EO → half turn
            const c = new Cube();
            if (side) c.C = side.C.slice();
            if (mi) c.apply(mi);
            for (const m of reverse(rev ? eo.normal : eo.inverse)) c.apply(m);
            c.moveTable(T54[rev]);
            for (const m of (rev ? eo.inverse : eo.normal)) c.apply(m);
            if (mn) c.apply(mn);
            if (mi) inverse.push(mi);
            if (mn) normal.push(mn);
            const [a0, a1] = F.drs;
            f2(depthN, readTw(c.C, a0), readCb(c.C, a0), readTw(c.C, a1), readCb(c.C, a1), -1);
            if (mi) inverse.pop();
            if (mn) normal.pop();
        }
    }
    function f1(left, depthN, side) {
        if (rzps.length>=maxNum) return;
        if (left==0) { go(depthN, side); return; }
        for (const m of F.names) {
            if (inverse.length>0 && !moveFollows(m, inverse[inverse.length-1])) continue;
            side.move(m);
            inverse.push(m);
            f1(left-1, depthN, side);
            inverse.pop();
            side.undo();
        }
    }

    for (let depth=0; depth<=maxDepth && rzps.length<maxNum; depth++) {
        post({type: "rzp_depth", depth});
        // d = EO の手数、depth-d = RZP の段だけの手数
        for (let d=Math.max(0, depth-stepMax); d<=depth; d++) {
            for (eo of eoDepth[d]) {
                F = frames[eo.axis];
                for (let depthI=0; depthI<=depth-d; depthI++) {
                    const depthN = depth-d-depthI;
                    if (niss=="never" && depthI>0 || niss=="before" && depthN>0 && depthI>0) continue;
                    rev = depthN<depthI;
                    const i = Math.min(depthN, depthI), n = Math.max(depthN, depthI);
                    if (i==0) go(n, null); else f1(i, n, new Cube());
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
        if (finishLog) finishLog.push(finish);
    }
    else post({type: "finish_fail", finish: `> ${maxFinishDepth}`, dr});
    return true;
}

// ===== 広域探索 =====
//  1. wideSearch: EO・RZP・DR の手数は設定のまま、件数の上限を外して全部調べ、最短に近いものだけを画面に足す。
//     finish は「いまの最短 + WIDE_GAP 手」に収まる深さだけを見る(ほとんどは距離表を1回引くだけで済む)。
//     最短と同じか1手差のものを出し、2手差までのものは、インサート探索で短くなったときに出す。
//  2. beyondSearch: 設定より深い所を裏で調べる。ルートは画面に出さず、もっと短い解があるかどうかだけを返す。
const WIDE_GAP = 2, WIDE_SHOW = 1, WIDE_MAX_SHOW = 100, WIDE_TIME = 10000;
// 裏で設定に足す手数(EO, RZP の段, DR)と時間の上限
const BEYOND_LEVELS = {1: {steps: [2], time: 8000}, 2: {steps: [2, 3], time: 25000}};
const BEYOND_EO = 1, BEYOND_DR = 2, WIDE_CHUNK = {0: 200, 2: 100, 3: 16};     // 1回に扱う EO の数(深くするほど RZP が増えるので少なく)
// 画面に出る手数(DR は EO からの合計)
const routeDepths = dr => {
    const eo = dr.rzp.eo.moves, rzp = eo+dr.rzp.moves;
    return {eo, step: dr.rzp.moves, rzp, dr: rzp+dr.moves};
};
const routeText = x => x.eo ? routeText(x.eo)+"/"+x.axis+"("+x.inverse.join(" ")+")"+x.normal.join(" ")
    : x.rzp ? routeText(x.rzp)+"/("+x.inverse.join(" ")+")"+x.normal.join(" ")
    : x.axis+"("+x.inverse.join(" ")+")"+x.normal.join(" ");
// EO を eoDepth 手、RZP を RZPMaxDepth+steps 手、DR を drDepth 手まで全部たどり、DR ごとに found を呼ぶ
function wideScan(scramble, data, known, {eoDepth, steps, drDepth, stepOver = 0, deadline, found}) {
    const silent = f => { TOOL_SILENT = true; try { return f(); } finally { TOOL_SILENT = false; } };
    // 画面にある EO / RZP は、その番号のものを使う
    const eos = silent(() => searchEO(scramble, eoDepth, data.EONiss, Infinity)).map(e => known.eo.get(routeText(e)) || e);
    // 今回の段で新しく増える RZP(前の段より深いもの)だけを返す
    const rzpsOf = (list, d0, d1) => {
        const all = data.RZPUse
            ? silent(() => searchRZP(scramble, list, d1, data.RZPNiss, Infinity, data.SpecialRZPTypes, data.ProbFilter, true, rzpStepOf(data)+stepOver))
            : list.flatMap(eo => XD_AXES.filter(a => a!=eo.axis).map(a => new RZP(scramble, eo, a, [], [], true)).filter(r => applyProbFilter(r, data.ProbFilter)));
        return all.filter(r => r.normal.length+r.inverse.length+r.eo.normal.length+r.eo.inverse.length>d0).map(r => known.rzp.get(routeText(r)) || r);
    };
    // EO を小分けにして、使い終わった RZP を残さない(メモリを抑える)
    let d0 = -1;
    for (const step of (data.RZPUse ? steps : steps.slice(0, 1))) {
        const d1 = data.RZPMaxDepth+step, chunk = WIDE_CHUNK[step];
        for (let i=0; i<eos.length && Date.now()<deadline; i+=chunk) {
            const rzps = rzpsOf(eos.slice(i, i+chunk), d0, d1);
            searchDR(scramble, rzps, drDepth, data.DRNiss, Infinity, data.finishMaxDepth, data.RestrictTriggerForm, null, null, {found, deadline});
        }
        d0 = d1;
    }
}
// DR に、limit 手以内の finish を付ける。設定の絞り込みに合わなければ null
function wideFinish(scramble, data, dr, limit) {
    if (limit<0 || finishStarts(scramble, dr).every(st => finishDistLB(st.C, st.E1, st.E2)>limit)) return null;
    const finish = searchFinish(scramble, dr, limit);
    if (!finish) return null;
    dr.measure(scramble);
    if (data.DRCases && !data.DRCases.includes(dr.htrSubset)) return null;
    const fn = finish.normal;
    finish.stages = analyzeFinish(scramble, dr, fn);
    finish.stages.cancelFirst = fn.length>0 && fn[0][0]==dr.lastMove()[0];
    finish.stages.cancelLast = fn.length>0 && fn[fn.length-1][0]==dr.firstMove()[0];
    return passMoveFilter(finish, dr, data.MoveFilter) ? finish : null;
}
const bestFinishOf = finishes => finishes.reduce((b, f) => f.stages ? Math.min(b, routeMoveTotals(f, f.dr).fin) : b, Infinity);
// 設定した手数を超えていないか(超えたものは画面に出さない)
const withinDepths = (d, data) => d.eo<=data.EOMaxDepth && (!data.RZPUse || d.rzp<=data.RZPMaxDepth && d.step<=rzpStepOf(data)) && d.dr<=data.DRMaxDepth;

function wideSearch(scramble, data, known) {
    const deadline = Date.now()+WIDE_TIME;
    let best = bestFinishOf(known.finishes), checked = 0;
    const news = [];
    const seen = new Set(known.finishes.map(f => routeText(f.dr)));
    const found = dr => {
        checked++;
        const d = routeDepths(dr);
        // finish の前後の打ち消しで減る分(2手まで)を見込む
        const limit = Math.min(data.finishMaxDepth, best+WIDE_GAP-d.dr);
        if (limit<0 || !withinDepths(d, data)) return;
        const key = routeText(dr);
        if (seen.has(key)) return;
        const finish = wideFinish(scramble, data, dr, limit);
        if (!finish) return;
        seen.add(key);
        const t = routeMoveTotals(finish, dr).fin;
        if (t<best) best = t;
        finish.hidden = true;
        news.push({finish, t});
        // 最短が更新されて見込みのなくなったものは捨てる
        if (news.length>=4000) { const keep = news.filter(x => x.t<=best+WIDE_GAP); news.length = 0; news.push(...(keep.length<3000 ? keep : keep.sort((a, b) => a.t-b.t).slice(0, 3000))); }
    };
    wideScan(scramble, data, known, {eoDepth: data.EOMaxDepth, steps: [0], drDepth: data.DRMaxDepth, deadline, found});
    // 最後に決まった最短をもとに、短い順に画面へ出す
    news.sort((a, b) => a.t-b.t);
    let shown = 0;
    for (const {finish, t} of news) {
        if (t>best+WIDE_GAP) break;
        if (t<=best+WIDE_SHOW && shown<WIDE_MAX_SHOW) { showRoute(scramble, finish, known); shown++; }
        known.finishes.push(finish);
    }
    return {checked, shown, timedOut: Date.now()>=deadline};
}
// 設定より深い所に、いまの最短より短い解があるか。あれば手数と、必要な EO / RZP / DR の手数を返す
function beyondSearch(scramble, data, known, level) {
    const {steps, time} = BEYOND_LEVELS[level], deadline = Date.now()+time;
    const now = bestFinishOf(known.finishes);
    let best = now, over = Infinity, need = null;
    const found = dr => {
        const d = routeDepths(dr);
        if (withinDepths(d, data)) return;
        const x = Math.max(0, d.eo-data.EOMaxDepth)+(data.RZPUse ? Math.max(0, d.rzp-data.RZPMaxDepth)+Math.max(0, d.step-rzpStepOf(data)) : 0)+Math.max(0, d.dr-data.DRMaxDepth);
        // 同じ手数なら、設定を広げる量が少ないものを選ぶ
        const finish = wideFinish(scramble, data, dr, Math.min(data.finishMaxDepth, best+(x<over ? 1 : 0)-d.dr));
        if (!finish) return;
        const t = routeMoveTotals(finish, dr).fin;
        if (t<now && (t<best || t==best && x<over)) { best = t; over = x; need = d; }
    };
    wideScan(scramble, data, known, {eoDepth: data.EOMaxDepth+BEYOND_EO, steps, stepOver: BEYOND_DR, drDepth: data.DRMaxDepth+BEYOND_DR, deadline, found});
    return {now, best: need ? best : null, need};
}
// ルートを画面に出す。EO・RZP がまだなければ先に出す
function showRoute(scramble, finish, known) {
    const dr = finish.dr, rzp = dr.rzp, eo = rzp.eo;
    if (!known.shown.has(eo.id)) { known.shown.add(eo.id); post({type: "eo", eo, wide: true}); }
    if (rzp.ARmNormal===undefined) rzp.measure(scramble);
    if (!known.shown.has("r"+rzp.id)) { known.shown.add("r"+rzp.id); post({type: "rzp", rzp}); }
    post({type: "dr", dr});
    post({type: "finish", finish});
    finish.hidden = false;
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

    constructor(scramble, rzp, normal, inverse, lite = false) {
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

        if (!lite) this.measure(scramble);
    }
    // 盤面の数値(HTRM と HTR subset)
    measure(scramble) {
        const {rzp, normal, inverse} = this;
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
        cube.run(scramble);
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

// ----- EO を保つ手だけで DR までの正確な手数 -----
// EO 軸を F/B、DR 軸を U/D に向けた座標(コーナーの向き × 中層のエッジの位置)で、全108万通りの距離を持つ。
// 正確な距離なので、DR に届かない枝には一度も入らない。
let DR_EXACT = null;
function drExact() {
    if (DR_EXACT) return DR_EXACT;
    const X = xdCoords(), {NT, NC, twMove, cbMove} = X;
    const dist = new Uint8Array(NT*NC).fill(255), Q = new Int32Array(NT*NC);
    const ms = XD_MOVES.map((m, i) => i).filter(i => !("FB".includes(XD_MOVES[i][0]) && XD_MOVES[i][1]!="2"));
    let head = 0, tail = 1;
    Q[0] = X.twT["U/D"]*NC+X.cbT["U/D"];
    dist[Q[0]] = 0;
    while (head<tail) {
        const x = Q[head++], t = x/NC|0, b = x%NC, d = dist[x]+1;
        for (const mi of ms) {
            const y = twMove[t*18+mi]*NC+cbMove[b*18+mi];
            if (dist[y]==255) { dist[y] = d; Q[tail++] = y; }
        }
    }
    // 面の名前の付け替え: (EO 軸, DR 軸) → F/B, U/D
    const gx = {U: "F", F: "D", D: "B", B: "U", R: "R", L: "L"}, gy = {F: "L", L: "B", B: "R", R: "F", U: "U", D: "D"};
    const maps = {}, Q2 = [{U: "U", D: "D", F: "F", B: "B", R: "R", L: "L"}];
    const seen = new Set();
    while (Q2.length) {
        const m = Q2.shift(), k = "UDFBRL".split("").map(f => m[f]).join("");
        if (seen.has(k)) continue;
        seen.add(k);
        for (const eo of XD_AXES) for (const dr of XD_AXES) {
            if (eo!=dr && "FB".includes(m[eo[0]]) && "UD".includes(m[dr[0]]) && !maps[eo+dr]) maps[eo+dr] = m;
        }
        for (const g of [gx, gy]) Q2.push(Object.fromEntries(Object.entries(m).map(([f, v]) => [f, g[v]])));
    }
    DR_EXACT = {dist, maps, X, frames: new Map()};
    return DR_EXACT;
}
const EO_KEEP_MOVES = {
    "F/B": ["F2", "B2", "R", "R2", "R'", "L", "L2", "L'", "U", "U2", "U'", "D", "D2", "D'"],
    "R/L": ["F", "F2", "F'", "B", "B2", "B'", "R2", "L2", "U", "U2", "U'", "D", "D2", "D'"],
    "U/D": ["F", "F2", "F'", "B", "B2", "B'", "R", "R2", "R'", "L", "L2", "L'", "U2", "D2"],
};
// 続けて回してよいか(同じ面は続けない、向かい合う面は決まった順だけ)
const moveFollows = (m, last) => !(m[0]==last[0] || m[0]=="F" && last[0]=="B" || m[0]=="R" && last[0]=="L" || m[0]=="U" && last[0]=="D");

function searchDR(scramble, rzps, maxDepth, niss, maxNum, maxFinishDepth, restrictTriggerForm = false, drCases = null, moveFilter = null, scan = null) {
    const E = drExact(), {NC, twMove, cbMove, readTw, readCb} = E.X, dist = E.dist;
    const rzpDepth = [];
    for (let d=0; d<=maxDepth; d++) rzpDepth[d] = [];
    for (const rzp of rzps) {
        const d = rzp.moves+rzp.eo.moves;
        if (d<=maxDepth) rzpDepth[d].push(rzp);
    }
    // (EO 軸, DR 軸) ごとの準備: 面の付け替え、スクランブル、手の一覧
    const frames = {};
    const frameOf = rzp => {
        const k = rzp.eo.axis+rzp.axis;
        if (frames[k]) return frames[k];
        const map = E.maps[k], fx = m => map[m[0]]+m.slice(1);
        const names = EO_KEEP_MOVES[rzp.eo.axis];
        const last = XD_AXES.find(a => a!=rzp.eo.axis && a!=rzp.axis);
        return frames[k] = {
            fx, names, last,
            scr: scramble.map(fx), inv: reverse(scramble).map(fx),
            idx: Object.fromEntries(XD_MOVES.map(m => [m, XD_MOVES.indexOf(fx(m))])),
            stepS: xdPermStep(Cube.makeTable(scramble.map(fx))), stepI: xdPermStep(Cube.makeTable(reverse(scramble).map(fx))),
            mi: names.map(m => XD_MOVES.indexOf(fx(m))),
            lastQT: names.map(m => (m[0]==last[0] || m[0]==last[2]) && m[1]!="2"),
            allow: names.map(a => names.map(b => moveFollows(b, a))),
        };
    };

    let num = 0;
    const normal = [], inverse = [];
    let F = null, rzp = null, rev = false, spec = null;

    // DR になった手順(normal / inverse)を調べて送る
    function leaf() {
        const lastAxis = F.last;
        let ok;
        if (restrictTriggerForm) {
            // T1, T2 は向き(primeの有無)を問わず、lastAxis のクォーターターンなら許可する。
            const isLastAxisQT = m => (m[0]==lastAxis[0] || m[0]==lastAxis[2]) && m[m.length-1]!="2";
            // 中間手を "dr-qt" / "dr-ht" / "eo-qt" / "eo-ht" に分類。lastAxis の手は null(対象外)。
            const classify = m => {
                const half = m[m.length-1]=="2";
                if (m[0]==rzp.axis[0] || m[0]==rzp.axis[2]) return half ? "dr-ht" : "dr-qt";
                if (m[0]==rzp.eo.axis[0] || m[0]==rzp.eo.axis[2]) return half ? "eo-ht" : "eo-qt";
                return null;
            };
            const n = spec.n;
            let win, pre;
            if (inverse.length==0) {
                win = n>0 ? normal.slice(-n) : [];
                pre = n>0 ? normal.slice(0, -n) : normal;
            } else if (normal.length==0) {
                win = inverse.slice(0, n);
                pre = inverse.slice(n);
            } else {
                return;
            }
            ok = !pre.some(isLastAxisQT) && checkTriggerWindow(win, spec, isLastAxisQT, isLastAxisQT, classify);
        } else {
            const first = inverse.length==0 || inverse.length==1 && inverse[0][0]==edgeMoves().first ? "" : inverse[0];
            const last = normal.length==0 || normal.length==1 && normal[0][0]==edgeMoves().last ? "" : normal[normal.length-1];
            ok = (first=="" || first==lastAxis[0]+"'" || first==lastAxis[2]+"'") &&
                (last=="" || last==lastAxis[0] || last==lastAxis[2]);
        }
        if (!ok) return;
        const dr = !rev ? new DR(scramble, rzp, normal, reverse(inverse), !!scan) : new DR(scramble, rzp, reverse(inverse), normal, !!scan);
        if (scan) {
            scan.found(dr);
            if (Date.now()>=scan.deadline) num = maxNum = -1;     // 時間切れ: 以降の枝をすべて止める
            return;
        }
        if (emitDR(scramble, dr, maxFinishDepth, drCases, moveFilter)) num++;
    }
    // normal / inverse の手がつながる、前の段の最後の手の面
    const edgeMoves = () => rev ? {first: rzp.lastMove()[0], last: rzp.firstMove()[0]} : {first: rzp.firstMove()[0], last: rzp.lastMove()[0]};

    // t, b = 盤面の座標、left = 残りの手数、prev = 前の手の番号(-1 = なし)
    function f(t, b, left, prev) {
        if (num>=maxNum) return;
        if (left==0) {
            if (dist[t*NC+b]==0) leaf();
            return;
        }
        if (dist[t*NC+b]>left) return;
        // DR trigger の形に限るとき、トリガーより前では最後の軸の quarter turn を使わない
        const noQT = restrictTriggerForm && left>spec.n;
        const {mi, names, lastQT, allow} = F;
        // 最初の手: 前の段の最後の手と同じ面は回さない(その形は始点の half turn で表す)
        //  rev のとき normal は dr.inverse なので、つながるのは RZP の inverse 側の最後の手
        const ban = edgeMoves().last;
        for (let k=0; k<names.length; k++) {
            if (noQT && lastQT[k]) continue;
            if (prev>=0 ? !allow[prev][k] : normal.length>0 ? !moveFollows(names[k], normal[normal.length-1]) : names[k][0]==ban) continue;
            normal.push(names[k]);
            f(twMove[t*18+mi[k]], cbMove[b*18+mi[k]], left-1, k);
            normal.pop();
        }
    }

    // RZP までを終えた盤面の表。revN / revI: 前の手と同じ面の half turn を足した形も始点にする
    const bases = new Map();
    const baseOf = (revI, revN) => {
        const key = (rev ? 4 : 0)+revI*2+revN;
        let e = bases.get(rzp);
        if (!e) bases.set(rzp, e = []);
        if (e[key]!==undefined) return e[key];
        if (revI && rzp.inverseLength()==0 || revN && rzp.normalLength()==0) return e[key] = null;
        const mI = revI ? rzp.firstMove()[0]+"2" : "", mN = revN ? rzp.lastMove()[0]+"2" : "";
        const pre = !rev
            ? [...(mI ? [mI] : []), ...reverse(rzp.inverse), ...reverse(rzp.eo.inverse)]
            : [...(mN ? [mN] : []), ...reverse(rzp.normal), ...reverse(rzp.eo.normal)];
        const post = !rev
            ? [...rzp.eo.normal, ...rzp.normal, ...(mN ? [mN] : [])]
            : [...rzp.eo.inverse, ...rzp.inverse, ...(mI ? [mI] : [])];
        let t = E.X.twT["U/D"], b = E.X.cbT["U/D"];
        for (const m of pre) { const i = F.idx[m]; t = twMove[t*18+i]; b = cbMove[b*18+i]; }
        const S = rev ? F.stepI : F.stepS;
        t = S.tw(t);
        b = S.cb(b);
        for (const m of post) { const i = F.idx[m]; t = twMove[t*18+i]; b = cbMove[b*18+i]; }
        // T: 反対側の手を先に回した盤面に、続けて当てるための表
        return e[key] = {t, b, mI, mN,
            T: niss=="always" && !restrictTriggerForm ? Cube.makeTable([...pre.map(F.fx), ...(!rev ? F.scr : F.inv), ...post.map(F.fx)]) : null};
    };
    const go = (depthN, cube) => {
        for (let revI=0; revI<2; revI++) for (let revN=0; revN<2; revN++) {
            const s0 = baseOf(revI, revN);
            if (!s0) continue;
            // rev のとき、normal は dr.inverse、inverse は dr.normal を表す
            const mi = rev ? s0.mN : s0.mI, mn = rev ? s0.mI : s0.mN;
            if (mi && inverse.length>0) continue;            // 反対側に手があるときは、その手のつながりで表せる
            let t = s0.t, b = s0.b;
            if (cube) {
                const C = s0.T.map(k => cube.C[k]);
                t = readTw(C, "U/D");
                b = readCb(C, "U/D");
            }
            if (dist[t*NC+b]>depthN) continue;
            if (mi) inverse.push(mi);
            if (mn) normal.push(mn);
            if (!(restrictTriggerForm && inverse.length>0 && (normal.length>0 || depthN>0))) f(t, b, depthN, -1);
            if (mi) inverse.pop();
            if (mn) normal.pop();
        }
    };
    // 反対側にも手を分ける形(NISS always)。反対側の手を先に全部ならべる
    const t0 = Date.now();
    const f1 = (left, depthN, cube) => {
        if (num>=maxNum || Date.now()-t0>30000) return;
        if (left==0) {
            const adj = rev ? rzp.lastMove() : rzp.firstMove();
            if (adj && inverse[inverse.length-1][0]==adj[0]) return;
            go(depthN, cube);
            return;
        }
        for (const m of F.names) {
            if (inverse.length>0 && !moveFollows(m, inverse[inverse.length-1])) continue;
            cube.move(F.fx(m));
            inverse.push(m);
            f1(left-1, depthN, cube);
            inverse.pop();
            cube.undo();
        }
    };

    for (let depth=0; depth<=maxDepth && num<maxNum; depth++) {
        if (!scan) post({type: "dr_depth", depth});
        for (let d=0; d<=depth; d++) {
            for (rzp of rzpDepth[d]) {
                if (num>=maxNum) break;
                spec = restrictTriggerForm ? getTriggerSpec(rzp.DRm) : null;
                if (restrictTriggerForm && !spec) continue;
                F = frameOf(rzp);
                for (let depthI=0; depthI<=depth-d; depthI++) {
                    const depthN = depth-d-depthI;
                    if (niss=="never" && depthI>0 || niss=="before" && depthN>0 && depthI>0) continue;
                    rev = depthN<depthI;
                    const n = Math.max(depthN, depthI), i = Math.min(depthN, depthI);
                    if (i==0) go(n, null);
                    else if (!restrictTriggerForm) f1(i, n, new Cube());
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
const finKey = (c, e1, e2) => (c*40320+e1)*24+e2;

// 完成状態から finishTableMax 手以内の状態(約2300万)の正確な距離。
//  DR 軸を保つ16通りの対称(y 回転・上下の反転・左右の鏡映)で同じものを1つにまとめ、型付き配列のハッシュ表に入れる。
//  キー = (コーナーの代表の番号*24+e2, e1)。A に k1 と e1 の上15ビット、V に e1 の最下位ビットと距離を入れる。
const finishTableMax = 9;
const FIN_SYM = (() => {
    // 対称ごとの手の対応。鏡映では回す向きが逆になる
    const inv = k => k=="" ? "'" : k=="'" ? "" : k;
    const gen = [
        m => ({F: "L", L: "B", B: "R", R: "F"}[m[0]] || m[0])+m.slice(1),
        m => ({U: "D", D: "U", F: "B", B: "F"}[m[0]] || m[0])+m.slice(1),
        m => ({R: "L", L: "R"}[m[0]] || m[0])+inv(m.slice(1)),
    ];
    const maps = [];
    for (let a=0; a<4; a++) for (let b=0; b<2; b++) for (let c=0; c<2; c++) {
        maps.push(FIN_MOVES.map(m => {
            for (let k=0; k<a; k++) m = gen[0](m);
            if (b) m = gen[1](m);
            if (c) m = gen[2](m);
            return FIN_MOVES.indexOf(m);
        }));
    }
    // 状態の番号 → 対称で写した状態の番号(完成状態から手をたどって作る)
    const table = (T, size) => {
        const out = new Uint16Array(16*size), seen = new Uint8Array(size), Q = new Int32Array(size);
        let head = 0, tail = 1;
        seen[0] = 1;
        while (head<tail) {
            const x = Q[head++];
            for (let mi=0; mi<FIN_MOVES.length; mi++) {
                const y = T[mi][x];
                if (seen[y]) continue;
                seen[y] = 1;
                Q[tail++] = y;
                for (let k=0; k<16; k++) out[k*size+y] = T[maps[k][mi]][out[k*size+x]];
            }
        }
        return out;
    };
    const C = table(FIN_CT, 40320), E1 = table(FIN_E1T, 40320), E2 = table(FIN_E2T, 24);
    // コーナーの代表: 16通りのうち番号が最小のもの
    const cls = new Int16Array(40320), first = new Uint8Array(40320), all = new Uint16Array(40320), rep = [];
    const idx = new Int16Array(40320).fill(-1);
    for (let c=0; c<40320; c++) {
        let min = 40320, k0 = 0, bits = 0;
        for (let k=0; k<16; k++) {
            const y = C[k*40320+c];
            if (y<min) { min = y; k0 = k; bits = 0; }
            if (y==min) bits |= 1<<k;
        }
        if (idx[min]<0) { idx[min] = rep.length; rep.push(min); }
        cls[c] = idx[min];
        first[c] = k0;
        all[c] = bits;
    }
    return {E1, E2, cls, first, all, rep};
})();
const FIN_HASH_BITS = 22, FIN_HASH_MASK = (1<<FIN_HASH_BITS)-1;
const finHashA = new Int32Array(1<<FIN_HASH_BITS).fill(-1);
const finHashV = new Uint8Array(1<<FIN_HASH_BITS);
const finHashSlot = (k1, k2) => (Math.imul(k1, 0x9E3779B1) ^ Math.imul(k2, 0x85EBCA77))>>>(32-FIN_HASH_BITS);
{
    const {E1, E2, cls, first, all, rep} = FIN_SYM;
    const put = (k1, e1, d) => {
        const a = k1<<15|e1>>1, lo = e1&1;
        let i = finHashSlot(k1, e1);
        while (finHashA[i]!=-1) {
            if (finHashA[i]==a && finHashV[i]>>4==lo) return false;
            i = (i+1)&FIN_HASH_MASK;
        }
        finHashA[i] = a;
        finHashV[i] = lo<<4|d;
        return true;
    };
    put(0, 0, 0);
    let P = new Int32Array([0, 0, 0]), n = 1, total = 1;
    for (let d=1; d<=finishTableMax; d++) {
        const P2 = d<finishTableMax ? new Int32Array(n*FIN_MOVES.length*3) : null;
        let n2 = 0;
        for (let q=0; q<n; q++) {
            const c = P[q*3], e1 = P[q*3+1], e2 = P[q*3+2];
            for (let mi=0; mi<FIN_MOVES.length; mi++) {
                const c2 = FIN_CT[mi][c], a2 = FIN_E1T[mi][e1], b2 = FIN_E2T[mi][e2], k = first[c2], q1 = cls[c2]*24;
                if (!put(q1+E2[k*24+b2], E1[k*40320+a2], d)) continue;
                total++;
                // 代表に写す対称が複数あるときは、その全部の形を入れておく
                const bits = all[c2];
                if (bits!=1<<k) for (let h=k+1; h<16; h++) if (bits>>h&1 && put(q1+E2[h*24+b2], E1[h*40320+a2], d)) total++;
                if (P2) {
                    P2[n2*3] = rep[cls[c2]]; P2[n2*3+1] = E1[k*40320+a2]; P2[n2*3+2] = E2[k*24+b2];
                    n2++;
                }
            }
        }
        P = P2;
        n = n2;
    }
    console.log("Finish table constructed:", total);
}
// 正確な距離(finishTableMax 以内)。なければ -1
const FS_CLS = FIN_SYM.cls, FS_FIRST = FIN_SYM.first, FS_E1 = FIN_SYM.E1, FS_E2 = FIN_SYM.E2;
function finTableGet(c, e1, e2) {
    const s = FS_FIRST[c], k1 = FS_CLS[c]*24+FS_E2[s*24+e2], x1 = FS_E1[s*40320+e1];
    const a = k1<<15|x1>>1, lo = x1&1;
    let i = finHashSlot(k1, x1);
    while (true) {
        const x = finHashA[i];
        if (x==-1) return -1;
        if (x==a && finHashV[i]>>4==lo) return finHashV[i]&15;
        i = (i+1)&FIN_HASH_MASK;
    }
}
// finish の手数の下限(表を引くだけ)
function finishDistLB(c, e1, e2) {
    let h = finTableGet(c, e1, e2);
    if (h>=0) return h;
    h = finishTableMax+1;
    const h2 = finishCornerE2Table[c*24+e2], h3 = finishEdgeTable[e1*24+e2];
    if (h2!=255 && h2>h) h = h2;
    if (h3!=255 && h3>h) h = h3;
    return h;
}

// BFSで距離表を作る。状態は (a, e2) の組、番号 = a*24+e2。255 = 未到達。
function buildDistTable(TA) {
    const size = 40320*24, T = new Uint8Array(size).fill(255), Q = new Int32Array(size);
    const NM = FIN_MOVES.length;
    let head = 0, tail = 1;
    T[0] = 0;
    while (head<tail) {
        const x = Q[head++], d = T[x]+1, a = x/24|0, b = x%24;
        for (let mi=0; mi<NM; mi++) {
            const y = TA[mi][a]*24+FIN_E2T[mi][b];
            if (T[y]==255) {
                T[y] = d;
                Q[tail++] = y;
            }
        }
    }
    return T;
}
// エッジ(U/D層8個 × E層4個)の距離。index = E1*24 + E2。
const finishEdgeTable = buildDistTable(FIN_E1T);
// コーナー + E層エッジ4個の並び の距離。index = C*24 + E2。
const finishCornerE2Table = buildDistTable(FIN_CT);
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
    // HTR(half turn だけ)で届く状態をすべて列挙して番号を付ける。to[番号*6 + 手] = 行き先の番号
    const HT = Object.keys(PD_HT), mv = HT.map(m => FIN_MOVES.indexOf(m));
    const keys = [0], id = new Map([[0, 0]]), to = [];
    for (let h=0; h<keys.length; h++) {
        const c = Math.floor(keys[h]/40320), e1 = keys[h]%40320;
        for (const mi of mv) {
            const k = FIN_CT[mi][c]*40320+FIN_E1T[mi][e1];
            let v = id.get(k);
            if (v===undefined) { id.set(k, v = keys.length); keys.push(k); }
            to.push(v);
        }
    }
    const n = keys.length;
    const cp = keys.map(k => Math.floor(k/40320)), ep = keys.map(k => k%40320);
    const permCache = new Map();
    const perm = x => { let p = permCache.get(x); if (!p) permCache.set(x, p = index2perm8(x)); return p; };
    // costMoves を1手、それ以外を0手と数えたときの、目標までの最小手数
    const dist01 = (goal, costMoves) => {
        const cost = HT.map(m => costMoves.includes(m)), dist = new Int8Array(n).fill(-1);
        let level = [];
        for (let i=0; i<n; i++) if (goal(i)) { dist[i] = 0; level.push(i); }
        for (let d=0; level.length>0; d++) {
            for (let h=0; h<level.length; h++) for (let m=0; m<6; m++) {
                const t = to[level[h]*6+m];
                if (!cost[m] && dist[t]<0) { dist[t] = d; level.push(t); }
            }
            const next = [];
            for (const x of level) for (let m=0; m<6; m++) {
                const t = to[x*6+m];
                if (cost[m] && dist[t]<0) { dist[t] = d+1; next.push(t); }
            }
            level = next;
        }
        return dist;
    };
    const names = {}, dists = {};
    for (const F of ["RL", "FB"]) {
        const a = names[F] = keys.map((_, i) => pdFeatureName(perm(cp[i]), perm(ep[i]), PD_FAM[F]));
        dists[F] = dist01(i => a[i]=="4B", PD_FAM[F].cost);
    }
    // FR(DR軸): <R2, L2, F2, B2> で揃う状態(E層エッジは無視)まで、U2/D2 が何回必要か
    const frOrbit = dist01(i => i==0, ["R2", "L2", "F2", "B2"]);
    const frDist = dist01(i => frOrbit[i]==0, ["U2", "D2"]);
    postDRTable = new Map();
    for (let i=0; i<n; i++) postDRTable.set(keys[i], {rl: names.RL[i]+dists.RL[i], fb: names.FB[i]+dists.FB[i], fr: frDist[i]});
    // LS: E層以外が揃っている(センターE2ズレ = U2 D2 の状態も含む)
    pdLSKeys = new Set([0, keys[to[to[HT.indexOf("U2")]*6+HT.indexOf("D2")]]]);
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

// 手の番号: 面(U L F R B D = 0〜5)*4 + 回転量(1〜3)。向かい合う面は MV_OPP
const MV_FACE = {U: 0, L: 1, F: 2, R: 3, B: 4, D: 5};
const MV_OPP = [5, 3, 4, 1, 2, 0];
const mvCode = m => MV_FACE[m[0]]*4+(m.length==1 ? 1 : m[1]=="2" ? 2 : 3);
const mvName = c => "ULFRBD"[c>>2]+["", "", "2", "'"][c&3];
// buf の先頭 n 手の打ち消しを整理して、残った手数を返す(simplifyMoves と同じ規則。buf を書き換える)
function simplifyCodes(buf, n) {
    let changed = true;
    while (changed) {
        changed = false;
        let k = 0;
        for (let i=0; i<n; i++) {
            const x = buf[i], f = x>>2;
            if (k>0 && buf[k-1]>>2==f) {
                const a = (buf[k-1]+x)&3;
                if (a) buf[k-1] = f<<2|a; else k--;
                changed = true;
            } else if (k>1 && buf[k-2]>>2==f && buf[k-1]>>2==MV_OPP[f]) {
                const a = (buf[k-2]+x)&3;
                if (a) buf[k-2] = f<<2|a; else { buf[k-2] = buf[k-1]; k--; }
                changed = true;
            } else {
                buf[k++] = x;
            }
        }
        n = k;
    }
    return n;
}
// スライス(E, E', E2, M, …, S2 = 0〜8)を入れたときの「面の手2つ + 持ち替え」を数値にしたもの
const SLICE_ID = {};
["E", "M", "S"].forEach((X, i) => ["", "'", "2"].forEach((k, j) => { SLICE_ID[X+k] = i*3+j; }));
let INS_CODES = null;
function insCodes() {
    if (INS_CODES) return INS_CODES;
    const IT = insTables();
    INS_CODES = Object.keys(SLICE_ID).map(m => {
        const sa = IT.sliceAs[m];
        return {m1: mvCode(sa.moves[0]), m2: mvCode(sa.moves[1]), rel: Uint8Array.from("ULFRBD", f => MV_FACE[IT.relabel[sa.rot][f]])};
    });
    return INS_CODES;
}
const EXP_BUF = new Uint8Array(256);
// スケルトン W(番号の列)に ins([位置, スライス番号, …] を位置の小さい順に)を入れた解の手数
function insertedLength(W, ins, cnt) {
    const IC = insCodes(), n = W.length, buf = EXP_BUF;
    let m0 = 0, m1 = 1, m2 = 2, m3 = 3, m4 = 4, m5 = 5, q = 0, k = 0;
    const map = MAP_BUF;
    map[0] = m0; map[1] = m1; map[2] = m2; map[3] = m3; map[4] = m4; map[5] = m5;
    for (let i=0; i<=n; i++) {
        while (q<cnt && ins[q*2]==i) {
            const s = IC[ins[q*2+1]];
            buf[k++] = map[s.m1>>2]<<2|(s.m1&3);
            buf[k++] = map[s.m2>>2]<<2|(s.m2&3);
            m0 = map[s.rel[0]]; m1 = map[s.rel[1]]; m2 = map[s.rel[2]]; m3 = map[s.rel[3]]; m4 = map[s.rel[4]]; m5 = map[s.rel[5]];
            map[0] = m0; map[1] = m1; map[2] = m2; map[3] = m3; map[4] = m4; map[5] = m5;
            q++;
        }
        if (i<n) buf[k++] = map[W[i]>>2]<<2|(W[i]&3);
    }
    return simplifyCodes(buf, k);
}
const MAP_BUF = new Uint8Array(6);

// 打ち消し(同じ面の連続、向かい合う面をはさんだ同じ面)を整理
function simplifyMoves(moves) {
    const n = moves.length, buf = n<=256 ? SIMP_BUF : new Uint8Array(n);
    for (let i=0; i<n; i++) buf[i] = mvCode(moves[i]);
    const k = simplifyCodes(buf, n), out = new Array(k);
    for (let i=0; i<k; i++) out[i] = mvName(buf[i]);
    return out;
}
const SIMP_BUF = new Uint8Array(256);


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

    // スライスインサート(最大2か所)。
    //  スケルトンの i 手目の後に入れたスライス x は、解全体の先頭に g = A x A^-1 を足したのと同じ(A = 最初の i 手)。
    //  残りのずれ Q = S^-1 rot W^-1 に対して g1 = Q、または g1 g2 = Q になる組を探す
    const X = {"U/D": "E", "F/B": "S", "R/L": "M"}[axis];
    const pairs = lsInsertPairs(scramble, skeleton, X);
    if (pairs.length==0) return {lsMoves, skeleton, insert: null, solution: null};
    // 面の回転に直して打ち消しを整理し、最も短いものを選ぶ
    const W = skeleton.map(mvCode), flat = [0, 0, 0, 0];
    let best = null, bestLen = Infinity;
    for (const ins of pairs) {
        ins.forEach((x, k) => { flat[k*2] = x.pos; flat[k*2+1] = SLICE_ID[x.move]; });
        const len = insertedLength(W, flat, ins.length);
        if (len<bestLen) { best = ins; bestLen = len; }
    }
    return {lsMoves, skeleton, insert: markInsertions(best), solution: expandInsertions(skeleton, best)};
}
function lsInsertPairs(scramble, skeleton, X) {
    const D = deepInit(), n = skeleton.length;
    const end = new Cube();
    end.run(scramble);
    for (const m of skeleton) end.apply(m);
    const rot = solvedFrame(end.C);
    if (!rot) return [];
    const sm = [X, X+"'", X+"2"];
    let A = D.id;
    const g = [], inv = [];
    for (let i=0; i<=n; i++) {
        const Ai = dInv(A);
        for (const x of sm) g.push(dComp(dComp(A, D.SL[x], new Uint8Array(30)), Ai, new Uint8Array(30)));
        if (i<n) A = dComp(A, D.P[skeleton[i]], new Uint8Array(30));
    }
    // スライスは位置によらず X → X' が逆、X2 は自分が逆
    const invOf = v => v-v%3+[1, 0, 2][v%3];
    const Q = dComp(dComp(dInv(dScramble(scramble)), rot, new Uint8Array(30)), dInv(A), new Uint8Array(30));
    const same = (a, b) => { for (let i=0; i<30; i++) if (a[i]!=b[i]) return false; return true; };
    const out = [];
    if (same(Q, D.id)) out.push([]);
    const at = new Map();
    g.forEach((x, v) => { const h = dHash(x); if (at.has(h)) at.get(h).push(v); else at.set(h, [v]); });
    const buf = new Uint8Array(30);
    for (let v=0; v<g.length; v++) {
        const i = v/3|0;
        if (same(g[v], Q)) out.push([{pos: i, move: sm[v%3]}]);
        dComp(g[invOf(v)], Q, buf);
        for (const w of at.get(dHash(buf)) || []) {
            if ((w/3|0)>i && same(g[w], buf)) out.push([{pos: i, move: sm[v%3]}, {pos: w/3|0, move: sm[w%3]}]);
        }
    }
    return out;
}
// スクランブルを、エッジとセンターの30枚だけで表したもの
const D_SCR = new WeakMap();
function dScramble(scramble) {
    let S = D_SCR.get(scramble);
    if (!S) {
        const D = deepInit();
        S = D.id;
        for (const m of scramble) S = dComp(S, D.P[m], new Uint8Array(30));
        D_SCR.set(scramble, S);
    }
    return S;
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
    // 後ろから展開する。同じ位置のものは、並びの後ろのものから(前のものが先に回る)
    for (const x of ins.map((x, i) => ({...x, i})).sort((a, b) => b.pos-a.pos || b.i-a.i)) {
        const sa = IT.sliceAs[x.move];
        const rel = IT.relabel[sa.rot];
        const after = list.slice(x.pos).map(m => rel[m[0]]+m.substr(1));
        list = [...list.slice(0, x.pos), ...sa.moves, ...after];
    }
    return simplifyMoves(list);
}

function isSolvedBy(scramble, moves) {
    const c = new Cube();
    c.run(scramble);
    for (const m of moves) c.move(m);
    for (let f=0; f<6; f++) for (let k=1; k<9; k++) if (c.C[f*9+k]!=c.C[f*9]) return false;
    return true;
}

// ===== 中層(スライス)のエッジの状態 =====
//  コーナーの向きに合わせて見て、スライス X(E/M/S)の4つのエッジがどう入れ替わっているかを調べる。
//  戻り値: {type, axis} type = "t"(そろっている) / "g"(対角どうしの交換) / "p"(axis の2面それぞれで交換) / "3e" / "2e" / "4e" / null(位置・向きが外れている)
let SLICE_FRAMES = null;
const SLICE_FACES = {E: ["F", "R", "B", "L"], M: ["U", "F", "D", "B"], S: ["U", "R", "D", "L"]};
function sliceState(C, X) {
    const face = i => "ULFRBD"[i/9|0];
    if (!SLICE_FRAMES) {
        SLICE_FRAMES = new Map();
        const cs = Cube.CORNER_STICKERS.flat();
        for (const a of ["", "x", "x2", "x'", "z", "z'"]) for (const b of ["", "y", "y2", "y'"]) {
            const c = new Cube();
            if (a) c.move(a);
            if (b) c.move(b);
            SLICE_FRAMES.set(cs.map(i => c.C[i]).join(""), c.C.slice());
        }
        SLICE_FRAMES.cs = cs;
    }
    const F = SLICE_FRAMES.get(SLICE_FRAMES.cs.map(i => C[i]).join(""));
    if (!F) return null;
    const ring = SLICE_FACES[X];
    const pos = Cube.EDGE_STICKERS.filter(p => p.every(i => ring.includes(face(i))));
    const perm = [];
    for (const p of pos) perm.push(pos.findIndex(q => F[q[0]]==C[p[0]] && F[q[1]]==C[p[1]] || F[q[1]]==C[p[0]] && F[q[0]]==C[p[1]]));
    if (perm.includes(-1)) return null;
    const moved = perm.filter((v, i) => v!=i).length;
    if (moved==0) return {type: "t"};
    if (moved<4) return {type: moved+"e"};
    if (perm.some((v, i) => perm[v]!=i)) return {type: "4e"};
    const common = pos[0].map(face).find(f => pos[perm[0]].map(face).includes(f));
    if (!common) return {type: "g"};
    return {type: "p", axis: {U: "U/D", D: "U/D", F: "F/B", B: "F/B", R: "R/L", L: "R/L"}[common]};
}
// VR(Vierergruppe Reduction): インサートを quarter turn のスライスと half turn のスライスに分け、
//  quarter turn だけを入れたときの中層の状態を調べる。half turn のスライスだけでそろう形なら返す。
function vrInfo(scramble, skeleton, insert) {
    if (!insert || insert.length==0) return null;
    const X = insert[0].move[0];
    if (insert.some(x => x.move[0]!=X)) return null;
    const qt = insert.filter(x => x.move[1]!="2"), ht = insert.filter(x => x.move[1]=="2");
    const c = new Cube();
    c.run(scramble);
    for (let i=0; i<=skeleton.length; i++) {
        for (const x of qt) if (x.pos==i) c.move(x.move);
        if (i<skeleton.length) c.move(skeleton[i]);
    }
    // インサートのあとに DR 以外の手(NISS の継ぎ目など)があると、残りは最後に別のスライスへ移る。
    //  E/M/S を全部見て、そろっていないものが1つだけのとき、それを残りとする
    const all = ["E", "M", "S"].map(Y => [Y, sliceState(c.C, Y)]);
    if (all.some(([, q]) => !q || !["t", "g", "p"].includes(q.type))) return null;
    const off = all.filter(([, q]) => q.type!="t");
    if (off.length>1) return null;
    const [Y, st] = off[0] || [X, {type: "t"}];
    return {slice: Y, qt: qt.map(x => ({mark: x.mark, move: x.move})), ht: ht.map(x => ({mark: x.mark, move: x.move})), state: st};
}

// ===== 同値変形 =====
//  DR の手順と同じ働きをする、同じ長さ以下の手順をすべて探す(前半・後半を表で突き合わせる)。
//  ignoreE: 中層のエッジとセンターは違ってもよい(スライスインサートの前に使う形)。
//   このとき全体が y^k 回ってもよい。k≠0 なら、そのあとは持ち直して続ける。
let VAR_LISTS = null;
function variantLists(d) {
    if (!VAR_LISTS) VAR_LISTS = [[{c: 0, a: 0, b: 0, seq: [], last: FIN_MOVES.length}]];
    while (VAR_LISTS.length<=d) {
        const out = [];
        for (const s of VAR_LISTS[VAR_LISTS.length-1]) for (let mi=0; mi<FIN_MOVES.length; mi++) {
            if (!FIN_ALLOW[s.last*FIN_MOVES.length+mi]) continue;
            out.push({c: FIN_CT[mi][s.c], a: FIN_E1T[mi][s.a], b: FIN_E2T[mi][s.b], seq: [...s.seq, mi], last: mi});
        }
        VAR_LISTS.push(out);
    }
    return VAR_LISTS[d];
}
function seqVariants(moves, axis, ignoreE, pre = [], post = []) {
    const fx = m => fixAxisMove(axis, m), ufx = m => XD_UNFIX[axis][m[0]]+m.slice(1);
    const base = simplifyMoves(moves).map(fx);
    if (base.some(m => !FIN_MOVES.includes(m))) return {error: "axis"};
    const n = base.length;
    if (n>12) return {error: "long"};
    const idx = m => FIN_MOVES.indexOf(m);
    const step = (s, mi) => [FIN_CT[mi][s[0]], FIN_E1T[mi][s[1]], FIN_E2T[mi][s[2]]];
    let T = [0, 0, 0];
    for (const m of base) T = step(T, idx(m));
    const targets = [{k: 0, T}];
    if (ignoreE) for (let k=1; k<4; k++) {
        T = step(step(T, idx("U")), idx("D'"));
        targets.push({k, T});
    }
    const invIdx = FIN_MOVES.map(m => idx(m.length==1 ? m+"'" : m[1]=="'" ? m[0] : m));
    const found = new Map();
    const LIMIT = 20000, SHOW = 200;
    let total = 0;
    // y^k 回った形のあとは、面の名前を付け替えて続ける(y: F→L→B→R→F)
    const yMap = {F: "L", L: "B", B: "R", R: "F", U: "U", D: "D"};
    const turn = (m, k) => { let f = m[0]; for (let i=0; i<k; i++) f = yMap[f]; return f+m.slice(1); };
    const fPre = pre.map(fx), fPost = post.map(fx);
    const lenWith = (w, k) => simplifyMoves([...fPre, ...w, ...fPost.map(m => turn(m, k))]).length;
    for (let L=0; L<=n; L++) {
        const la = L>>1, lb = L-la;
        const map = new Map();
        const key = s => ignoreE ? s[0]*40320+s[1] : (s[0]*40320+s[1])*24+s[2];
        for (const x of variantLists(la)) {
            const k = key([x.c, x.a, x.b]);
            if (!map.has(k)) map.set(k, []);
            map.get(k).push(x.seq);
        }
        for (const y of variantLists(lb)) for (const {k, T} of targets) {
            let s = T;
            for (const mi of y.seq) s = step(s, mi);
            const hit = map.get(key(s));
            if (!hit) continue;
            for (const a of hit) {
                const w = [...a, ...y.seq.slice().reverse().map(mi => invIdx[mi])].map(mi => FIN_MOVES[mi]);
                if (simplifyMoves(w).length!=L) continue;
                // 向かい合う面の順番だけの違いは1つにまとめる
                for (let i=0; i+1<w.length; i++) if (w[i][0]=="D" && w[i+1][0]=="U" || w[i][0]=="B" && w[i+1][0]=="F" || w[i][0]=="L" && w[i+1][0]=="R") [w[i], w[i+1]] = [w[i+1], w[i]];
                const t = w.join(" ");
                if (found.has(t)) continue;
                total++;
                if (found.size<LIMIT) found.set(t, {w, k});
            }
        }
    }
    const qtOf = w => w.filter(m => m[1]!="2").length;
    const list = [...found.values()].map(x => ({...x, tot: lenWith(x.w, x.k)}));
    list.sort((x, y) => x.tot-y.tot || x.w.length-y.w.length || x.k-y.k || qtOf(x.w)-qtOf(y.w));
    const items = list.slice(0, SHOW).map(({w, k, tot}) => {
        const c = new Cube();
        for (const m of [...reverse(base), ...w]) c.move(m);
        const e = sliceState(c.C, "E");
        return {moves: w.map(ufx), k, len: w.length, tot, e: e && e.type=="p" ? {type: "p", axis: xdUnfixAxis(axis, e.axis)} : e,
            qt: qtOf(w), same: k==0 && e && e.type=="t"};
    });
    items.sort((x, y) => x.tot-y.tot || x.len-y.len || (y.same-x.same) || x.k-y.k || x.qt-y.qt);
    // 持ち直しの向き(元の軸での名前)
    const rot = {"U/D": "y", "F/B": "z", "R/L": "x"}[axis], rev = axis=="F/B" ? XD_UNFIX[axis].U=="B" : axis=="R/L" ? XD_UNFIX[axis].U=="L" : false;
    const holds = ["", rev ? rot : rot+"'", rot+"2", rev ? rot+"'" : rot];
    return {n, nTot: lenWith(base, 0), items, total, input: base.map(ufx), holds};
}
// U/D 軸に向けた座標の軸の名前を、元の向きの名前に戻す
function xdUnfixAxis(axis, a) {
    return {U: "U/D", D: "U/D", F: "F/B", B: "F/B", R: "R/L", L: "R/L"}[XD_UNFIX[axis][a[0]]];
}

// ===== EO の見逃しチェック =====
//  設定に関係なく、maxDepth 手以下の EO を全部出し、軸・bad edge の数・HTR 的に等価な組を付ける。
let TOOL_SILENT = false;
function eoCheckList(scramble, maxDepth) {
    TOOL_SILENT = true;
    let eos;
    try { eos = searchEO(scramble, maxDepth, "always", 20000); } finally { TOOL_SILENT = false; }
    const c = new Cube();
    c.run(scramble);
    const bad = {};
    for (const a of ["F/B", "R/L", "U/D"]) bad[a] = c.eoBadEdge(a);
    const eq = eoEquivalence(eos);
    return {bad, eos: eos.map(e => ({id: e.id, axis: e.axis, normal: e.normal, inverse: e.inverse, htr: eq[e.id] ? eq[e.id].htr : []}))};
}
// 入力された手順が本当に EO になっているか(どの軸か)
function eoAxesOf(scramble, normal, inverse) {
    const c = new Cube();
    for (const m of [...reverse(inverse), ...scramble, ...normal]) c.move(m);
    return ["F/B", "R/L", "U/D"].filter(a => c.eoBadEdge(a)==0);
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
    const half = FIN_MOVES.map((m, i) => i).filter(i => FIN_MOVES[i][1]=="2");
    // half turn だけで届くコーナー(96通り)・U/D 層のエッジ(576通り)に小さい番号を付ける
    const compact = T => {
        const id = new Int16Array(40320).fill(-1), list = [0];
        id[0] = 0;
        for (let h=0; h<list.length; h++) for (const mi of half) {
            const y = T[mi][list[h]];
            if (id[y]<0) { id[y] = list.length; list.push(y); }
        }
        return {id, list};
    };
    const K = compact(FIN_CT), A = compact(FIN_E1T), nA = A.list.length*24;
    // half turn だけで揃う状態(HTR)
    const inSet = new Uint8Array(K.list.length*nA), Q = new Int32Array(inSet.length);
    let head = 0, tail = 1;
    inSet[0] = 1;
    while (head<tail) {
        const x = Q[head++], b = x%24, a = (x/24|0)%A.list.length, c = x/nA|0;
        for (const mi of half) {
            const y = K.id[FIN_CT[mi][K.list[c]]]*nA+A.id[FIN_E1T[mi][A.list[a]]]*24+FIN_E2T[mi][b];
            if (!inSet[y]) { inSet[y] = inSet[x]+1; Q[tail++] = y; }
        }
    }
    const has = (c, e1, e2) => K.id[c]>=0 && A.id[e1]>=0 && inSet[K.id[c]*nA+A.id[e1]*24+e2]>0;
    // half turn だけで揃えるときの正確な手数(HTR でなければ 99)
    const dist = (c, e1, e2) => K.id[c]>=0 && A.id[e1]>=0 && inSet[K.id[c]*nA+A.id[e1]*24+e2] ? inSet[K.id[c]*nA+A.id[e1]*24+e2]-1 : 99;
    // (コーナー, E 層), (U・D 層の辺, E 層) の組での HTR までの最短(より強い下限)
    const dist2 = T => {
        const d = new Int8Array(40320*24).fill(-1), Q2 = new Int32Array(40320*24);
        let h = 0, t = 0;
        for (let q=0; q<tail; q++) {
            const x = Q[q];
            const i = (T==FIN_CT ? K.list[x/nA|0] : A.list[(x/24|0)%A.list.length])*24+x%24;
            if (d[i]<0) { d[i] = 0; Q2[t++] = i; }
        }
        while (h<t) {
            const i = Q2[h++], x = i/24|0, e2 = i%24, k = d[i]+1;
            for (let mi=0; mi<NM; mi++) {
                const j = T[mi][x]*24+FIN_E2T[mi][e2];
                if (d[j]<0) { d[j] = k; Q2[t++] = j; }
            }
        }
        return d;
    };
    HTRB = {has, dist, cbd: dist2(FIN_CT), abd: dist2(FIN_E1T)};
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
        if (depth>0 && H.has(c, a, b)) {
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
    if (H.has(c2.C, c2.E1, c2.E2)) {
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
//  「2つのスライス」のエッジだけになったスケルトンに、解全体のどこかへスライスを最大4つ入れて解く。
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
    // HTR になったあとは half turn だけなので、half turn だけでの距離を使う(より強い下限。届かないものは 99)
    const cdH = new Int8Array(40320).fill(99);
    fr = [...goals].filter(([, g]) => g.k%2==0).map(([c]) => c);
    for (const c of fr) cdH[c] = 0;
    for (let d=1; fr.length; d++) {
        const nf = [];
        for (const c of fr) for (let mi=0; mi<FIN_MOVES.length; mi++) {
            if (FIN_MOVES[mi][1]!="2") continue;
            const y = FIN_CT[mi][c];
            if (cdH[y]==99) { cdH[y] = d; nf.push(y); }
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
    DEEP = {T, ids, pos, P, SL, id: Uint8Array.from({length: 30}, (_, i) => i), goals, cd, cdH, cls, H1: new Int32Array(30).map((_, i) => Math.imul(i+1, 0x9E3779B1)|1)};
    return DEEP;
}
// コーナーが(持ち替えを除いて)そろっている盤面 C について、エッジとセンターもそろったときの配置。そろっていなければ null
let D_ROTS = null;
function solvedFrame(C) {
    if (!D_ROTS) {
        const D = deepInit(), T = Cube.moveTable;
        const cs = Cube.CORNER_STICKERS.flat();
        D_ROTS = {cs, map: new Map()};
        for (const a of ["", "x", "x2", "x'", "z", "z'"]) for (const b of ["", "y", "y2", "y'"]) {
            let t = [...Array(54).keys()];
            for (const r of [a, b]) if (r) t = Cube.composite([t, T[r]]);
            const q = new Cube();
            D_ROTS.map.set(cs.map(i => q.C[t[i]]).join(""), Uint8Array.from(D.ids.map(v => D.pos[t[v]])));
        }
    }
    let k = "";
    for (const i of D_ROTS.cs) k += C[i];
    return D_ROTS.map.get(k) || null;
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
const dHead = new Int32Array(1<<D_HB);

// エッジ12個とセンター2個のステッカーを見れば、30枚全部が決まる(残りは同じピースの裏側と反対側のセンター)。
//  ハッシュは「場所ごと・値ごとの乱数の和」。組み合わせた配置のハッシュを、配列を作らずに直接計算できる
const D_NR = 14;
let D_REP = null, D_Z = null;
function dRepInit() {
    const D = deepInit();
    D_REP = Uint8Array.from([...Cube.EDGE_STICKERS.map(p => D.pos[p[0]]), D.pos[4], D.pos[22]]);
    D_Z = new Int32Array(D_NR*30);
    let x = 0x2545F491;
    for (let i=0; i<D_Z.length; i++) { x ^= x<<13; x ^= x>>>17; x ^= x<<5; D_Z[i] = x|0; }
}
let dNextL = new Int32Array(1<<16), dKeyL = new Int32Array(1<<16), dPAL = new Int16Array(1<<16), dPBL = new Int16Array(1<<16), dCostL = new Int8Array(1<<16);

// スケルトン W(面の回転の列)に、軸 axes のスライスを最大4つ入れて、limit 手以内で解く最短を探す
//  g1 g2 = Q g4^-1 g3^-1 の両側を突き合わせる(gk = k 番目のインサートを解全体の先頭に直したもの)
//  axes が3つのときも、1つの解で使うのは2軸まで(2軸を使うものが Double Slice。E, E', E2 は同じ1軸)。
//  room4: 1つ1つの手数の増減の足し算からの、ずれの見込み。大きいほど取りこぼしが減り、時間がかかる
function deepInsertInto(D, Sinv, W, rot, axes, limit, all = null, room4 = 3) {
    if (!D_REP) dRepInit();
    const n = W.length, slack = limit-n, tol = room4-2;
    if (slack<-4) return null;
    const codes = Uint8Array.from(W, mvCode);
    // A = W の最初の i 手
    let A = D.id;
    const sA = [], sI = [], sPos = [], sId = [], sAx = [], sCost = [];
    const seen = new Map(), one = [0, 0];
    for (let i=0; i<=n; i++) {
        const Ai = dInv(A);
        for (const X of axes) for (const k of ["", "2", "'"]) {
            const g = dComp(dComp(A, D.SL[X+k], new Uint8Array(30)), Ai, new Uint8Array(30));
            const h = dHash(g);
            const last = seen.get(h);
            seen.set(h, i);
            if (last===i-1 || last===i) continue;         // 平行な手をはさんだだけの同じもの
            one[0] = i; one[1] = SLICE_ID[X+k];
            const cost = insertedLength(codes, one, 1)-n;
            if (cost>slack+room4) continue;
            sA.push(g); sI.push(dInv(g)); sPos.push(i); sId.push(one[1]); sAx.push(X); sCost.push(cost);
        }
        if (i<n) A = dComp(A, D.P[W[i]], new Uint8Array(30));
    }
    const m = sA.length, Z = D_Z, R = D_REP, NR = D_NR;
    // 目標: g1 g2 g3 g4 = Q = S^-1 rot W^-1
    const Q = dComp(dComp(Sinv, rot, new Uint8Array(30)), dInv(A), new Uint8Array(30));
    // 見るステッカーだけを取り出しておく
    const gR = new Uint8Array(m*NR), iR = new Uint8Array(m*NR);
    for (let a=0; a<m; a++) for (let r=0; r<NR; r++) { gR[a*NR+r] = sA[a][R[r]]; iR[a*NR+r] = sI[a][R[r]]; }
    const hashOf = (g, x, o) => { let h = 0; for (let r=0; r<NR; r++) h = h+Z[r*30+g[x[o+r]]]|0; return h; };
    let best = null, bestLen = limit+1;
    const flat = [0, 0, 0, 0, 0, 0, 0, 0];
    const tryIns = (a, b, c, d) => {
        let k = 0;
        let used = 0;
        for (const v of [a, b, c, d]) if (v>=0) { flat[k*2] = sPos[v]; flat[k*2+1] = sId[v]; used |= 1<<(sId[v]/3|0); k++; }
        if (used==7) return;
        const len = insertedLength(codes, flat, k);
        if (all ? len>limit : len>=bestLen) return;
        const NAMES = Object.keys(SLICE_ID);
        const ins = [];
        for (let q=0; q<k; q++) ins.push({pos: flat[q*2], move: NAMES[flat[q*2+1]]});
        if (all) {
            all.push({insert: ins, solution: expandInsertions(W, ins)});
            return;
        }
        bestLen = len;
        best = ins;
    };
    // 左側: 0〜2個
    dHead.fill(-1);
    let cnt = 0, minPair = 99;
    const add = (h, a, b, cost) => {
        if (cnt>=dKeyL.length) {
            const grow = T => { const t = new T.constructor(T.length*2); t.set(T); return t; };
            dNextL = grow(dNextL); dKeyL = grow(dKeyL); dPAL = grow(dPAL); dPBL = grow(dPBL); dCostL = grow(dCostL);
        }
        dKeyL[cnt] = h; dPAL[cnt] = a; dPBL[cnt] = b; dCostL[cnt] = cost;
        dNextL[cnt] = dHead[h&D_HM]; dHead[h&D_HM] = cnt++;
    };
    add(hashOf(D.id, R, 0), -1, -1, 0);
    for (let a=0; a<m; a++) {
        const ga = sA[a];
        add(hashOf(D.id, gR, a*NR), a, -1, sCost[a]);
        const room = slack+room4-sCost[a], pa = sPos[a], xa = sAx[a];
        for (let b=a+1; b<m; b++) {
            if (sCost[b]>room || sPos[b]==pa && sAx[b]==xa) continue;
            const c = sCost[a]+sCost[b];
            if (c<minPair) minPair = c;
            const o = b*NR;
            let h = 0;
            for (let r=0, z=0; r<NR; r++, z+=30) h = h+Z[z+ga[gR[o+r]]]|0;
            add(h, a, b, c);
        }
    }
    // 右側。q = Q g4^-1 (g3^-1)
    const look = (g, x, o, h, c, d, cc) => {
        for (let e=dHead[h&D_HM]; e>=0; e=dNextL[e]) {
            if (dKeyL[e]!=h) continue;
            const a = dPAL[e], b = dPBL[e];
            // 4つより少ないときは左側だけで数える(同じものを2度数えない)
            if (d>=0 && (b<0 || b>=(c>=0 ? c : d))) continue;
            if (n+cc+dCostL[e]>bestLen+tol) continue;                 // 隣り合うインサートで1手ぶん縮む余裕を見る
            const ga = a<0 ? D.id : sA[a];
            let ok = true;
            for (let r=0; r<NR && ok; r++) ok = g[x[o+r]]==(b<0 ? ga[R[r]] : ga[gR[b*NR+r]]);
            if (ok) tryIns(a, b, c, d);
        }
    };
    look(Q, R, 0, hashOf(Q, R, 0), -1, -1, 0);
    const Qd = new Uint8Array(30);
    for (let d=0; d<m; d++) {
        const cd = sCost[d];
        if (n+cd+minPair<=bestLen+tol) look(Q, iR, d*NR, hashOf(Q, iR, d*NR), -1, d, cd);
        dComp(Q, sI[d], Qd);
        const pd = sPos[d], xd = sAx[d];
        for (let c=0; c<d; c++) {
            const cc = cd+sCost[c];
            if (cc>slack+room4 || n+cc+minPair>bestLen+tol || sPos[c]==pd && sAx[c]==xd) continue;
            const o = c*NR;
            let h = 0;
            for (let r=0, z=0; r<NR; r++, z+=30) h = h+Z[z+Qd[iR[o+r]]]|0;
            if (dHead[h&D_HM]>=0) look(Qd, iR, o, h, c, d, cc);
        }
    }
    return best ? {insert: best, solution: expandInsertions(W, best)} : null;
}

// 入力されたスケルトン(コーナーがそろい、1つか2つのスライスだけが残っている形)に、スライスを最大4つ入れて解く方法を並べる
function insertFinder(scramble, normal, inverse) {
    const D = deepInit();
    const W = simplifyMoves([...normal, ...reverse(inverse)]);
    if (W.length>30) return {error: "long"};
    const c = new Cube();
    for (const m of [...scramble, ...W]) c.move(m);
    sliceState(c.C, "E");                                     // 向きの表を作る
    const F = SLICE_FRAMES.get(SLICE_FRAMES.cs.map(i => c.C[i]).join(""));
    if (!F) return {error: "corner"};
    // コーナーに合わせてそろった向きと、その持ち替え
    const rot = solvedFrame(c.C);
    const left = {}, bad = [];
    for (const X of ["E", "M", "S"]) {
        left[X] = sliceState(c.C, X);
        if (!left[X] || left[X].type!="t") bad.push(X);
    }
    const centerOff = [...Array(6).keys()].some(f => c.C[f*9+4]!=F[f*9+4]);
    // もう揃っているときは、スライスを入れて短くなるものだけを探す
    const done = bad.length==0 && !centerOff;
    let S = Uint8Array.from({length: 30}, (_, i) => i);
    for (const m of scramble) S = dComp(S, D.P[m], new Uint8Array(30));
    const seen = new Set(), res = [];
    for (const extra of done ? [-1] : [1, 3, 5]) {
        const all = [];
        // DR の途中に入れたスライスは最後には別の層に散らばるので、軸は決めつけない(1つの解で使うのは2軸まで)
        deepInsertInto(D, dInv(S), W, rot, ["E", "M", "S"], W.length+extra, all, done ? 5 : 3);
        for (const x of all) {
            const k = x.solution.join(" ")+"|"+x.insert.map(i => i.pos+i.move).join();
            if (!seen.has(k)) { seen.add(k); res.push(x); }
        }
        if (res.length>=8) break;
    }
    // 同じ解になる入れ方は、インサートの少ないものを1つだけ
    const bySol = new Map();
    for (const x of res) {
        const k = x.solution.join(" "), y = bySol.get(k);
        if (!y || x.insert.length<y.insert.length) bySol.set(k, x);
    }
    const items = [...bySol.values()].sort((a, b) => a.solution.length-b.solution.length || a.insert.length-b.insert.length).slice(0, 40)
        .map(x => { const insert = markInsertions(x.insert); return {insert, solution: x.solution, vr: vrInfo(scramble, W, insert)}; });
    return {skeleton: W, left, bad, centerOff, done, items, total: bySol.size};
}

// 1つの DR について、cur 手より短い解をインサートで探す。必ず HTR を作ってから、スライスだけが残る形に進む
// 調べ終えたスケルトン(軸ごと)→ 何手以内を探して見つからなかったか。違う DR から同じスケルトンになることが多い
let DEEP_TRIED = new Map();
function deepSearch(scramble, dr, cur, deadline, seeds = []) {
    const D = deepInit(), H = htrbInit();
    const rzp = dr.rzp, eo = rzp.eo, axis = dr.axis;
    const N = [...eo.normal, ...rzp.normal, ...dr.normal];
    const I = [...eo.inverse, ...rzp.inverse, ...dr.inverse];
    const Irev = reverse(I);
    const fx = m => fixAxisMove(axis, m);
    const ufx = m => XD_UNFIX[axis][m[0]]+m.slice(1);
    // DR 軸を U/D にそろえた向きで計算する
    const fScr = fixedScramble(scramble, axis), fN = N.map(fx), fIrev = Irev.map(fx);
    const cube = new Cube();
    for (const m of fIrev) cube.apply(m);
    cube.run(fScr);
    for (const m of fN) cube.apply(m);
    const c2 = new Cube2(cube);
    const Sinv = dInv(dScramble(fScr));
    const pre = simplifyMoves([...fN, ...fIrev]).length;
    let limit = cur-1, best = null, nodes = 0;
    const NM = FIN_MOVES.length;
    const path = new Int8Array(40);
    const cN = fN.map(mvCode), cI = fIrev.map(mvCode), cM = FIN_MOVES.map(mvCode);
    const buf = new Uint8Array(128);
    // X の前の盤面 = I^-1 S N
    let stP = D.id;
    for (const m of fIrev) stP = dComp(stP, D.P[m], new Uint8Array(30));
    stP = dComp(stP, dScramble(fScr), new Uint8Array(30));
    for (const m of fN) stP = dComp(stP, D.P[m], new Uint8Array(30));
    const firstBan = N.length>0 ? fx(N[N.length-1])[0] : "";
    let cut = -1;                 // 初めて HTR になったときの手数(まだなら -1)
    let st = new Uint8Array(30), q = new Uint8Array(30);
    let seeding = false;
    const leaf = (c, depth) => {
        let k = 0;
        for (const x of cN) buf[k++] = x;
        for (let i=0; i<depth; i++) buf[k++] = cM[path[i]];
        for (const x of cI) buf[k++] = x;
        k = simplifyCodes(buf, k);
        if (k>limit+3) return;
        // 残りのエッジが、どのスライスにあるか(X の後の盤面を、コーナーの向きに合わせて見る)
        const goal = D.goals.get(c), rot = goal.rot;
        st.set(stP);
        for (let i=0; i<depth; i++) { dComp(st, D.P[FIN_MOVES[path[i]]], q); const t = st; st = q; q = t; }
        const bad = [];
        for (const x of ["E", "M", "S"]) if (D.cls[x].some(i => st[i]!=rot[i])) bad.push(x);
        if (bad.length>2) return;
        const axes = bad.slice();
        // センターのずれ(持ち替え)は、その軸のスライスを入れないと戻らない
        if (goal.k%2==1 && !axes.includes("E")) axes.push("E");
        if (axes.length==0 && (goal.k || goal.flip)) axes.push("E");
        if (axes.length>2) return;
        // 1軸で足りる(または、もう揃っている)ときも、別の軸のスライスを組み合わせると打ち消しで短くなることがある
        const wide = axes.length<2;
        if (k>limit+(axes.length==0 ? 3 : axes.length==1 ? 2 : 1)) return;
        const useAxes = wide ? ["E", "M", "S"] : axes;
        let key = axis+useAxes.join("");
        for (let i=0; i<k; i++) key += String.fromCharCode(64+buf[i]);
        if (DEEP_TRIED.get(key)>=limit) return;
        const W = [];
        for (let i=0; i<k; i++) W.push(mvName(buf[i]));
        const r = deepInsertInto(D, Sinv, W, rot, useAxes, limit, null, seeding ? 5 : 3);
        if (r) {
            limit = r.solution.length-1;
            best = {X: Array.from(path.subarray(0, depth), mi => FIN_MOVES[mi]), W, cut, ins: r.insert, solution: r.solution, bad: bad.length ? bad : axes, solved: axes.length==0};
        } else {
            DEEP_TRIED.set(key, limit);
        }
    };
    let L = 0;
    const HALF = FIN_MOVES.map(m => m[1]=="2"), BAN = FIN_MOVES.map(m => m[0]==firstBan);
    const {cd, cdH} = D, {cbd, abd} = H;
    const f = (c, a, b, depth, prev) => {
        if (nodes>DEEP_NODES) return;
        nodes++;
        // HTR になったら、そのあとは half turn だけ
        const enter = cut<0 && cbd[c*24+b]==0 && abd[a*24+b]==0 && H.has(c, a, b);
        if (enter) cut = depth;
        if (depth==L) {
            if (cut>=0 && cdH[c]==0) leaf(c, depth);
        } else if (depth+(cut<0 ? Math.max(cd[c], cbd[c*24+b], abd[a*24+b]) : cdH[c])<=L) {
            const base = prev*NM;
            for (let mi=0; mi<NM; mi++) {
                if (!FIN_ALLOW[base+mi] || cut>=0 && !HALF[mi] || depth==0 && BAN[mi]) continue;
                path[depth] = mi;
                f(FIN_CT[mi][c], FIN_E1T[mi][a], FIN_E2T[mi][b], depth+1, mi);
            }
        }
        if (enter) cut = -1;
    };
    // すでに見つかっている finish と LS も、そのままスケルトンとして試す(HTR のあとが half turn だけのもの)
    seeding = true;
    for (const seq of seeds) {
        let c = c2.C, a = c2.E1, b = c2.E2, ok = seq.length<path.length;
        cut = H.has(c, a, b) ? 0 : -1;
        seq.forEach((m, i) => {
            const mi = FIN_MOVES.indexOf(fx(m));
            if (mi<0 || cut>=0 && !HALF[mi]) { ok = false; return; }
            path[i] = mi;
            c = FIN_CT[mi][c]; a = FIN_E1T[mi][a]; b = FIN_E2T[mi][b];
            if (cut<0 && H.has(c, a, b)) cut = i+1;
        });
        if (ok && cut>=0 && cdH[c]==0) leaf(c, seq.length);
    }
    seeding = false;
    cut = -1;
    // 揃うスケルトンだけを、完成までの距離表で枝刈りしながら短い順に並べる。Double Slice を入れると短くなることがある
    let left2 = 0, tried = 0;
    const g = (c, a, b, depth, prev) => {
        if (left2<=0 || tried>=DEEP_SOLVED) return;
        left2--;
        const enter = cut<0 && cbd[c*24+b]==0 && abd[a*24+b]==0 && H.has(c, a, b);
        if (enter) cut = depth;
        if (depth==L) {
            if (cut>=0 && c==0 && a==0 && b==0) { tried++; leaf(c, depth); }
        } else if (depth+(cut<0 ? Math.max(cbd[c*24+b], abd[a*24+b], finishDistLB(c, a, b)) : H.dist(c, a, b))<=L) {
            const base = prev*NM;
            for (let mi=0; mi<NM; mi++) {
                if (!FIN_ALLOW[base+mi] || cut>=0 && !HALF[mi] || depth==0 && BAN[mi]) continue;
                path[depth] = mi;
                g(FIN_CT[mi][c], FIN_E1T[mi][a], FIN_E2T[mi][b], depth+1, mi);
            }
        }
        if (enter) cut = -1;
    };
    left2 = Math.min(DEEP_NODES, 20000);
    for (L=finishDistLB(c2.C, c2.E1, c2.E2); pre+L<=limit+4 && left2>0 && tried<DEEP_SOLVED && Date.now()<deadline; L++) g(c2.C, c2.E1, c2.E2, 0, NM);
    for (L=D.cd[c2.C]; pre+L<=limit+3 && nodes<=DEEP_NODES && Date.now()<deadline; L++) f(c2.C, c2.E1, c2.E2, 0, NM);
    if (!best) return null;
    // 元の向きに戻す(スライスは面に合わせて名前と向きが変わる)
    const X = best.X.map(ufx);
    const skeleton = best.W.map(ufx);
    const insert = markInsertions(best.ins.map(x => ({pos: x.pos, move: deepUnfixSlice(axis, x.move)})));
    const solution = expandInsertions(skeleton, insert);
    if (solution.length!=best.solution.length || !isSolvedBy(scramble, solution)) return null;
    const htrMoves = X.slice(0, best.cut), dsMoves = X.slice(best.cut);
    return {
        htrMoves, dsMoves, skeleton, insert, solution, vr: vrInfo(scramble, skeleton, insert),
        slices: best.bad.map(x => deepUnfixSlice(axis, x)[0]).sort(),     // スケルトンに残っているスライス
        solved: best.solved,                                              // スライスを入れなくても揃うスケルトン
        insAxes: [...new Set(insert.map(x => x.move[0]))].sort(),         // 入れたスライスの軸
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
        return H.has(c.C, c.E1, c.E2);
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
const DEEP_SOLVED = 100;      // 1つの DR で調べる、揃ったスケルトンの数
let finishLog = null;      // 見つかった finish(広域探索とインサート探索で使う)
// finish のうち、そのままスケルトンとして使えるもの
const deepSeeds = finish => {
    const st = finish.stages || {}, out = [finish.normal];
    if (st.lsx && st.htr && st.lsx.lsMoves) out.push([...st.htr.moves, ...st.lsx.lsMoves]);
    return out;
};
// 見つかった DR を、短い順に浅く → 残りの時間で上位を深く調べる。短くなったものは finish を差し替えて送り直す
function deepRun(scramble, finishes, budget, moveFilter, known) {
    const t0 = Date.now(), deadline = t0+budget;
    const items = finishes.filter(f => f.stages).map(f => ({f, t: routeMoveTotals(f, f.dr).fin}));
    let improved = 0, checked = 0;
    const seen = new Set();
    // [調べる量, 件数の上限, 最短から何手差までを見るか]
    for (const [nodes, max, gap] of [[5000, 150, 6], [60000, Infinity, 3], [5000, Infinity, 5]]) {
        items.sort((a, b) => a.t-b.t);
        const top = items.length ? items[0].t : 0;
        let i = 0;
        for (const it of items.slice()) {
            if (Date.now()>=deadline || i>=max || it.t>top+gap) break;
            i++;
            if (nodes==5000 && seen.has(it)) continue;
            DEEP_NODES = nodes;
            let r = null;
            try { r = deepSearch(scramble, it.f.dr, it.t, deadline, deepSeeds(it.f)); } catch (err) { r = null; }
            if (!seen.has(it)) { seen.add(it); checked++; }
            if (!r) continue;
            const old = it.f.stages.deep;
            it.f.stages.deep = r;
            if (!passMoveFilter(it.f, it.f.dr, moveFilter)) { it.f.stages.deep = old; continue; }
            it.t = r.solution.length;
            improved++;
            if (!it.f.hidden) post({type: "finish", finish: it.f, update: true});
            else if (it.t<=Math.min(top, ...items.map(x => x.t))+WIDE_SHOW) showRoute(scramble, it.f, known);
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

    if (lsx && lsx.insert) {
        try { lsx.vr = vrInfo(scramble, lsx.skeleton, lsx.insert); } catch (err) { lsx.vr = null; }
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

// 軸を U/D に向けたスクランブル(軸ごとに1回だけ作る)
const FIXED_SCR = new WeakMap();
function fixedScramble(scramble, axis) {
    let e = FIXED_SCR.get(scramble);
    if (!e) FIXED_SCR.set(scramble, e = {});
    return e[axis] || (e[axis] = scramble.map(m => fixAxisMove(axis, m)));
}
// finish 探索の開始状態。前後の手と同じ面の half turn(first / last)を足したものも含めて最大4通り。
//  DR に1回だけ作って使い回す(non-EDH では同じ DR を深さを変えて何度も探す)
const FIN_STARTS = new WeakMap();
function finishStarts(scramble, dr) {
    let out = FIN_STARTS.get(dr);
    if (out) return out;
    const T = stickerTables(), MT = T.MT, ax = T.axis[dr.axis], S = fixedScrambleTable(scramble, dr.axis);
    const {eo} = dr.rzp, rzp = dr.rzp;
    const N = T.N, I = T.I;
    let n = 0, k = 0;
    for (const a of [eo.normal, rzp.normal, dr.normal]) for (const m of a) N[n++] = ax[mvCode(m)];
    for (const a of [eo.inverse, rzp.inverse, dr.inverse]) for (const m of a) I[k++] = ax[mvCode(m)];
    // 盤面 = (inverse の逆手順) → スクランブル → normal。場所 s にあるステッカーが、そろった盤面のどこのものかを後ろからたどる
    const P = T.P;
    for (let q=0; q<20; q++) {
        let p = T.slots[q];
        for (let i=n-1; i>=0; i--) p = MT[N[i]*54+p];
        p = S[p];
        for (let i=0; i<k; i++) p = MT[(I[i]&28|4-(I[i]&3))*54+p];
        // DR なら U/D 面には U/D のステッカー、E 層の F/B 面には F/B のステッカーがある。違えば DR ではない(finish はない)
        if (T.main[p]!=(q<16 ? 1 : 2)) {
            FIN_STARTS.set(dr, out = []);
            return out;
        }
        P[q] = p;
    }
    const at = pre => {
        const w = T.piece, id = pre<0 ? null : pre*54;
        let c = 0, e1 = 0, e2 = 0;
        for (let q=0; q<7; q++) c = c<<3|w[id===null ? P[q] : MT[id+P[q]]];
        for (let q=8; q<15; q++) e1 = e1<<3|w[id===null ? P[q] : MT[id+P[q]]];
        for (let q=16; q<20; q++) e2 = e2<<2|w[id===null ? P[q] : MT[id+P[q]]];
        return {C: Cube2.permIndex[c], E1: Cube2.permIndex[e1], E2: T.idx4[e2]};
    };
    // 順番は (first なし, last なし), (なし, あり), (あり, なし), (あり, あり)
    const last = k>0 ? I[k-1]&28|2 : -1, first = n>0 ? N[n-1]&28|2 : -1;
    const A = [{last: "", c: at(-1)}];
    if (last>=0) A.push({last: mvName(last), c: at(last)});
    out = A.map(({last, c}) => ({first: "", last, C: c.C, E1: c.E1, E2: c.E2}));
    if (first>=0) {
        const name = mvName(first), mi = FIN_MOVES.indexOf(name);
        // 前の手が DR 軸以外の面でも half turn は DR を保つので、必ず FIN_MOVES にある
        for (const {last, c} of A) out.push({first: name, last, C: FIN_CT[mi][c.C], E1: FIN_E1T[mi][c.E1], E2: FIN_E2T[mi][c.E2]});
    }
    out.banFace = n>0 ? mvName(N[n-1])[0] : "";
    FIN_STARTS.set(dr, out);
    return out;
}
let STICKER_T = null;
function stickerTables() {
    if (STICKER_T) return STICKER_T;
    // MT[手の番号*54 + i] = 手のあと i にあるステッカーが、手の前にいた場所
    const MT = new Uint8Array(24*54);
    for (let f=0; f<6; f++) for (let a=1; a<4; a++) MT.set(Cube.moveTable[mvName(f*4+a)], (f*4+a)*54);
    const axis = {};
    for (const a of XD_AXES) {
        axis[a] = new Uint8Array(24);
        for (let f=0; f<6; f++) for (let k=1; k<4; k++) axis[a][f*4+k] = mvCode(fixAxisMove(a, mvName(f*4+k)));
    }
    // Cube2 と同じ番号の、コーナー8・U/D 層のエッジ8・E 層のエッジ4の場所(U/D 面、E 層は F/B 面のステッカー)
    const cor = [[0, 9, 38], [2, 36, 29], [6, 18, 11], [8, 27, 20], [45, 17, 24], [47, 26, 33], [51, 44, 15], [53, 35, 42]];
    const e1 = [[1, 37], [3, 10], [5, 28], [7, 19], [46, 25], [48, 16], [50, 34], [52, 43]];
    const e2 = [[41, 12], [21, 14], [23, 30], [39, 32]];
    const piece = new Uint8Array(54);
    for (const g of [cor, e1, e2]) g.forEach((p, i) => p.forEach(x => { piece[x] = i; }));
    // 1 = U/D 面のコーナー・エッジ、2 = E 層のエッジの F/B 面、0 = それ以外の向き
    const main = new Uint8Array(54);
    for (const p of [...cor, ...e1]) main[p[0]] = 1;
    for (const p of e2) main[p[0]] = 2;
    const idx4 = new Uint8Array(256);
    for (let p=0; p<24; p++) { const v = index2perm4(p); idx4[v[0]<<6|v[1]<<4|v[2]<<2|v[3]] = p; }
    STICKER_T = {MT, axis, piece, main, idx4, slots: [...cor, ...e1, ...e2].map(p => p[0]), N: new Uint8Array(64), I: new Uint8Array(64), P: new Uint8Array(20)};
    return STICKER_T;
}
function fixedScrambleTable(scramble, axis) {
    const S = fixedScramble(scramble, axis);
    return S.table || (S.table = Uint8Array.from(Cube.makeTable(S)));
}

// DR から最短の finish を探す(反復深化)。最短の中で最初に見つかったものを返す
function searchFinish(scramble, dr, maxDepth) {
    const starts = finishStarts(scramble, dr);
    // 最初の1手で回せない面(前のステップの最後と同じ面)。
    const firstBanFace = starts.banFace;
    const NM = FIN_MOVES.length;
    const path = new Int8Array(32);
    const CT = FIN_CT, E1T = FIN_E1T, E2T = FIN_E2T, ETab = finishEdgeTable, CETab = finishCornerE2Table;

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
        return new Finish(dr, out.map(m => XD_UNFIX[dr.axis][m[0]]+m.slice(1)));
    };

    // 下限より浅い所は探さない
    const lb = starts.map(st => finishDistLB(st.C, st.E1, st.E2));
    for (let depth=Math.min(...lb); depth<=maxDepth; depth++) {
        for (let i=0; i<starts.length; i++) {
            const st = starts[i];
            if (lb[i]<=depth && f(st.C, st.E1, st.E2, 0, depth, NM)) return makeFinish(st, depth);
        }
    }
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

let XD_COORDS = null;
// コーナーの向き(2187通り)と、中層のエッジ4本の位置(495通り)の座標
function xdCoords() {
    if (XD_COORDS) return XD_COORDS;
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

    // 盤面(ステッカー)から座標を読む
    function readTw(C, c) {
        const cols = XD_AXIS_COLORS[c];
        const a = cols[0], b = cols[1];
        let x = 0;
        for (let i=7; i>=0; i--) {
            const p = CS[i], u = C[p[0]], v = C[p[1]];
            x = x*3+(u==a || u==b ? 0 : v==a || v==b ? 1 : 2);
        }
        return twIndex[x];
    }
    function readCb(C, c) {
        const a = XD_AXIS_COLORS[c][0], b = XD_AXIS_COLORS[c][1];
        let x = 0;
        for (let i=0; i<12; i++) {
            const u = C[ES[i][0]], v = C[ES[i][1]];
            if (u!=a && u!=b && v!=a && v!=b) x |= 1<<i;
        }
        return cbIndex[x];
    }
    XD_COORDS = {CS, ES, faceOf, DEST, corOf, corK, edgOf, edgK, twTarget, twIndex, twList, NT, twMove, twT, cbIndex, cbList, NC, cbMove, cbT, readTw, readCb};
    return XD_COORDS;
}

// c 色ステッカーが P の面にないコーナーの数(コーナーの向きの番号ごと)
const XD_BC = {};
function xdBadCorners(P) {
    if (XD_BC[P]) return XD_BC[P];
    const X = xdCoords(), tab = new Int8Array(X.NT);
    for (let t=0; t<X.NT; t++) {
        let y = X.twList[t], x = X.twTarget[P], n = 0;
        for (let i=0; i<8; i++) { if (y%3!=x%3) n++; y = y/3|0; x = x/3|0; }
        tab[t] = n;
    }
    return XD_BC[P] = tab;
}
// 座標 (t, b) に、手順全体(どこのステッカーがどこから来るかの表 T)をまとめて当てる
function xdPermStep(T) {
    const X = xdCoords(), dest = new Uint8Array(54);
    T.forEach((from, i) => { dest[from] = i; });
    const c = new Uint16Array(24), e = new Uint16Array(12);
    X.CS.forEach((p, i) => p.forEach((f, k) => { c[i*3+k] = X.corK[dest[f]]*3**X.corOf[dest[f]]; }));
    X.ES.forEach((p, i) => { e[i] = 1<<X.edgOf[dest[p[0]]]; });
    return {
        tw(t) { let x = X.twList[t], y = 0; for (let i=0; i<24; i+=3) { y += c[i+x%3]; x = x/3|0; } return X.twIndex[y]; },
        cb(b) { const x = X.cbList[b]; let y = 0; for (let i=0; i<12; i++) if (x>>i&1) y |= e[i]; return X.cbIndex[y]; },
    };
}

function xdInit() {
    if (XD) {
        return XD;
    }
    const {CS, ES, faceOf, DEST, corOf, corK, edgOf, edgK, twTarget, twIndex, twList, NT, twMove, twT, cbIndex, cbList, NC, cbMove, cbT, readTw, readCb} = xdCoords();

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
        bcTab[P] = xdBadCorners(P);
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
            // extra: 数が多いときは、解が出たものだけ画面に出す
            seos.push({id: st.id, side, c: st.c, e: st.e, mis: st.mis, seo: st.seo, pre: st.pre, fromEO: !!st.fromEO, extra: used>400});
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
                cc.C = C0.slice();
                for (const m of path) cc.apply(m);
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
                        for (const m of reverse(mS)) oc.apply(m);
                        for (const m of reverse(scramble)) oc.apply(m);
                        for (const m of mO) oc.apply(m);
                    } else {
                        for (const m of reverse(mS)) oc.apply(m);
                        oc.run(scramble);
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
                        cc.C = OC.slice();
                        for (const m of p2) cc.apply(m);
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
            cc.C = C.slice();
            for (const m of path) cc.apply(m);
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
        const isDR = (() => { const cc = new Cube(); cc.C = C.slice(); return cc.drBadCorner(c2)==0 && cc.drBadEdge(c2)==0; })();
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
    for (const m of path) c.apply(m);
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
    for (const m of reverse(other)) c.apply(m);
    c.run(sd=="normal" ? scramble : reverseOf(scramble));
    for (const m of mine) c.apply(m);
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
        for (const m of seq) fc.apply(XD_FIX[P][m[0]]+m.substr(1));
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
            for (const m of seq) z.apply(m);
            for (const m of H) z.apply(m);
            // スライス修正: DR で、しかもコーナーもエッジも HTR(スライスのずれは無視)になる手順
            const iU = FIN_MOVES.indexOf("U"), iD = FIN_MOVES.indexOf("D'");
            const wBase = new Cube();
            for (const m of seq) wBase.apply(XD_FIX[c][m[0]]+m.slice(1));
            for (const m of H) wBase.apply(XD_FIX[c][m[0]]+m.slice(1));
            const isHTRAfter = f2 => {
                const w = new Cube();
                w.C = wBase.C.slice();
                for (const m of f2) w.apply(XD_FIX[c][m[0]]+m.slice(1));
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
    const eo = new EO(scramble, dummyAxis, [], [], true);
    const rzp = new RZP(scramble, eo, drAxis, [], [], true, true);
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
// 盤面 base(どこのステッカーがどこから来たかの表、軸は U/D 向き)に moves(元の向きの手)を続けた DR の、finish の手数の下限
function finishLBFrom(base, moves, axis) {
    const T = stickerTables(), MT = T.MT, ax = T.axis[axis], N = T.N, n = moves.length, w = T.piece;
    for (let i=0; i<n; i++) N[i] = ax[mvCode(moves[i])];
    let c = 0, e1 = 0, e2 = 0;
    for (let q=0; q<20; q++) {
        if (q==7 || q==15) continue;
        let p = T.slots[q];
        for (let i=n-1; i>=0; i--) p = MT[N[i]*54+p];
        const v = w[base[p]];
        if (T.main[base[p]]!=(q<16 ? 1 : 2)) return Infinity;
        if (q<7) c = c<<3|v; else if (q<15) e1 = e1<<3|v; else e2 = e2<<2|v;
    }
    return finishDistLB(Cube2.permIndex[c], Cube2.permIndex[e1], T.idx4[e2]);
}

// finish の手数の下限(searchFinish と同じ開始状態に、表の値を使う)
function finishLowerBound(scramble, dr) {
    let lb = Infinity;
    for (const st of finishStarts(scramble, dr)) {
        lb = Math.min(lb, finishDistLB(st.C, st.E1, st.E2)+(st.first ? 1 : 0)+(st.last ? 1 : 0));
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
                cc.C = C.slice();
                for (const m of path) cc.apply(m);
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
    const extraSeo = new Map();
    for (const s of seos) if (s.extra) extraSeo.set(s.id, s); else post({type: "xdr_seo", seo: s});
    partials = partials.filter(p => !extraSeo.has(p.seoId));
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
    const offer = (g, r, dr, finish, deep = null) => {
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
        if (deep) finish.stages.deep = deep;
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
        if (finishStarts(scramble, dr).length==0) return null;      // 中層のエッジが裏返っていて、DR になっていない
        // スライス修正を後に回すパターンは、修正後に HTR(0c0)になっているものだけ
        if (r.late && dr.htrSubset!="0c0") return null;
        return dr;
    };

    // 一覧に入らなかったものも含めた、インサート探索の候補 {r, dr, key = DR の手数 + finish の下限}
    const pool = [];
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
            const key = r.total+finishLowerBound(scramble, dr);
            groupOf(r).items.push({r, dr, key, done: false});
            pool.push({r, dr, key});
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

    // スライス修正だけを fix に替えたルート(選んでいない種類なら null)
    const altRoute = ({r, base}, fix) => {
        const xs = xdPairCount(fix);
        const kind = r.fe==8 && xs==2 ? "pseudo" : (r.e==(r.drAxis || r.c) ? "wrong" : (xs==0 ? "eofree" : "fe"));
        return opt.types[kind] ? {...r, fix, xs, kind, total: base+fix.length, alt: true} : null;
    };
    // EDH で見つかる形(EO を保つ手だけで DR)か
    const edhLike = (r, fix) => {
        const xsSide = r.xsSide || r.side, fixSide = r.fixSide || xsSide;
        if (!(fixSide==xsSide && xsSide==r.side && (r.drAxis || r.c)==r.c)) return false;
        const C = xdSideCube(r.side, scramble, [], r.side=="normal" ? r.pre : []).C;
        return xdEDHFindable(xdInit(), C, [...r.seo, ...(r.rzpMoves || []), ...r.xsMoves, ...fix], r.c, opt.edhEOMaxDepth-r.pre.length);
    };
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
            const baseT = Uint8Array.from(Cube.makeTable([...reverse(other), ...(fixSide=="normal" ? scramble : reverseOf(scramble)), ...mine].map(fx)));
            fixes = xdFixRange(X, cube.C, drAxis, lf, r.fix.length, maxD, opt.altPerLeaf)
                .map(fix => ({fix, score: base+fix.length+finishLBFrom(baseT, fix, drAxis)}));
            fixes.sort((a, b) => a.score-b.score || a.fix.length-b.fix.length);
            fixes = fixes.filter(f => f.score-SLACK-2<=bestAll+8).slice(0, 400);
            fixCache.set(leaf, fixes);
            }
            if (pass==1 && opt.deepPool>0) {
                for (const {fix, score} of fixes) {
                    if (score>bestAll+opt.deepGap) break;
                    pool.push({leaf, fix, key: score});
                }
            }
            for (const fo of fixes) {
                const {fix, score} = fo;
                if (Date.now()>tEnd(pass)) { if (pass==1) XDR_TIES_CUT = true; break; }
                if (fix.join(" ")==r.fix.join(" ")) continue;
                const r2 = altRoute(leaf, fix);
                if (!r2) continue;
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
        // 一覧に入らなかった DR も、見込みのある順に調べる。最短以下の解になったものだけを足す
        if (opt.deepPool>0) {
            DEEP_NODES = 5000;
            for (const it of its) bestAll = Math.min(bestAll, it.num);
            pool.sort((a, b) => a.key-b.key);
            const seenDR = new Set(its.map(it => routeText(it.dr)));
            let n = 0;
            for (const p of pool) {
                if (Date.now()>=deadline || n>=opt.deepPool || p.key>bestAll+opt.deepGap) break;
                const r = p.r || altRoute(p.leaf, p.fix);
                const dr = p.dr || r && makeDR(r);
                if (!dr) continue;
                const k = routeText(dr);
                if (seenDR.has(k)) continue;
                seenDR.add(k);
                n++;
                let d = null;
                try { d = deepSearch(scramble, dr, bestAll+1, deadline); } catch (err) { d = null; }
                if (!d || p.leaf && edhLike(r, p.fix)) continue;
                const finish = searchFinish(scramble, dr, opt.finishMaxDepth);
                if (!finish) continue;
                offer(groupOf(r), r, dr, finish, d);
            }
        }
        for (const g of groups.values()) { g.list.sort((a, b) => a.num-b.num || a.r.total-b.r.total); trim(g); }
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
        dr.rzp.eo.measure(scramble);
        dr.rzp.measure(scramble);
        if (extraSeo.has(r.seoId)) {
            post({type: "xdr_seo", seo: extraSeo.get(r.seoId)});
            extraSeo.delete(r.seoId);
        }
        post({type: "xdr", route, dr, finish: finish || null});
    }
    return posted;
}

// RZP の段だけの最大手数(99 = 制限なし)
const rzpStepOf = data => data.RZPStepMax===undefined ? 99 : +data.RZPStepMax;

// ===== 解の読み替え: できあがった解(最短解など)を EDH / non-EDH の段に分ける =====
//  解の前から i 手を normal 側、後ろから j 手を inverse 側(NISS)で先に決めたと見ると、残りは真ん中の手だけになる。
//  盤面はその残りだけで決まるので、残りに使われる手の種類から、EO・DR・HTR がどこでできているかが分かる。
function interpretSolution(scramble, sol, eoMax = 5) {
    const n = sol.length, X = xdInit(), HT = htrbInit();
    const qt = sol.map(m => m[1]=="2" ? null : XD_FACE_AXIS[m[0]]);
    const inv = reverse(sol);                    // inverse 側から見た手
    // [lo, hi) の中で、ban の軸の四分の一回転を含まない区間(それ以上広げられないもの)
    const runs = (lo, hi, ban) => {
        const out = [];
        let a = lo;
        for (let k=lo; k<=hi; k++) if (k==hi || ban.includes(qt[k])) { out.push([a, k]); a = k+1; }
        return out;
    };
    // 残り [a, b) だけで揃う盤面が、軸 d の HTR(half turn だけで揃う)か
    const isHTR = (a, b, d) => {
        let c = 0, e1 = 0, e2 = 0;
        for (const m of reverse(sol.slice(a, b))) {
            const k = FIN_MOVES.indexOf(fixAxisMove(d, m));
            if (k<0) return false;
            c = FIN_CT[k][c]; e1 = FIN_E1T[k][e1]; e2 = FIN_E2T[k][e2];
        }
        return HT.has(c, e1, e2);
    };
    const htrMemo = new Map();
    // DR の区間 [a, b) の中で、いちばん早く HTR になる所(残りがいちばん長い区間)
    const htrRun = (a, b, d) => {
        const key = a+","+b+d;
        if (htrMemo.has(key)) return htrMemo.get(key);
        let best = [b, b];
        for (let len=b-a; len>0; len--) {
            let hit = null;
            for (let i=a; i+len<=b; i++) if (isHTR(i, i+len, d)) { hit = [i, i+len]; if (i==a || i+len==b) break; }
            if (hit) { best = hit; break; }
        }
        htrMemo.set(key, best);
        return best;
    };
    const drInfo = (a, b, d) => {
        const c = xdSideCube("normal", scramble, sol.slice(0, a), inv.slice(0, n-b));
        const [hp, sub] = c.hyperParity(d);
        return {axis: d, HTRm: `${c.htrBadEdge(d)}e${c.htrBadCorner(d)}c`, hyperParity: hp, htrSubset: sub};
    };
    const step = (kind, from, to, more = {}) => ({
        kind, normal: sol.slice(from[0], to[0]), inverse: inv.slice(n-from[1], n-to[1]),
        count: to[0]-from[0]+from[1]-to[1], total: to[0]+n-to[1], ...more,
    });
    const tail = (dr, d) => {        // DR より後の段
        const h = htrRun(dr[0], dr[1], d);
        const rest = sol.slice(h[0], h[1]);
        const breaks = rest.some(m => m[1]!="2");
        const steps = [];
        if (h[1]>h[0]) steps.push(step("HTR", dr, h, {breaks}));
        steps.push(step("finish", h[1]>h[0] ? h : dr, [h[0], h[0]]));
        return {htr: h[0]+n-h[1], steps};
    };

    // ---- EDH: EO → RZP → DR → HTR → finish
    const edh = [];
    for (const a of XD_AXES) for (const [i1, j1] of runs(0, n, [a])) {
        const eoN = i1+n-j1;
        for (const d of XD_AXES) {
            if (d==a) continue;
            const b = XD_AXES.find(x => x!=a && x!=d);
            for (const dr of runs(i1, j1, [b])) {
                const t = tail(dr, d), drN = dr[0]+n-dr[1];
                edh.push({a, d, b, eo: [i1, j1], dr, t, eoN, drN, score: eoN+drN+t.htr});
            }
        }
    }
    edh.sort((x, y) => x.score-y.score || x.drN-y.drN);
    const outE = [];
    const seenE = new Set();
    for (const x of edh) {
        const key = [x.eo, x.dr].join("|");
        if (seenE.has(key)) continue;
        seenE.add(key);
        if (outE.length>=3) break;
        const all0 = [0, n], cube = xdSideCube("normal", scramble, sol.slice(0, x.eo[0]), inv.slice(0, n-x.eo[1]));
        const steps = [step("EO", all0, x.eo, {axis: x.a, drm: `${cube.drBadEdge(x.d)}e${cube.drBadCorner(x.d)}c`, drAxis: x.d})];
        // RZP: 最後の軸の四分の一回転(DR trigger)が始まる前まで
        let u = x.eo[0], v = x.eo[1];
        while (u<x.dr[0] && qt[u]!=x.b) u++;
        while (v>x.dr[1] && qt[v-1]!=x.b) v--;
        const hasTrig = u<x.dr[0] || v>x.dr[1];
        if (hasTrig) {
            const rc = xdSideCube("normal", scramble, sol.slice(0, u), inv.slice(0, n-v));
            const drm = `${rc.drBadEdge(x.d)}e${rc.drBadCorner(x.d)}c`;
            steps.push(step("RZP", x.eo, [u, v], {drm, drAxis: x.d}));
            // 知られている DR trigger の形か
            let trigger = null;
            if (u==x.dr[0] || v==x.dr[1]) {
                const win = u==x.dr[0] ? inv.slice(n-v, n-x.dr[1]) : sol.slice(u, x.dr[0]);
                const spec = getTriggerSpec(drm);
                const isB = m => XD_FACE_AXIS[m[0]]==x.b && m[1]!="2";
                const cls = m => { const h = m[1]=="2" ? "ht" : "qt", ax = XD_FACE_AXIS[m[0]]; return ax==x.d ? "dr-"+h : ax==x.a ? "eo-"+h : null; };
                if (spec && spec.n>0 && checkTriggerWindow(win, spec, isB, isB, cls)) trigger = win.join(" ");
            }
            steps.push(step("DR", [u, v], x.dr, {info: drInfo(x.dr[0], x.dr[1], x.d), trigger}));
        } else {
            steps.push(step("DR", x.eo, x.dr, {info: drInfo(x.dr[0], x.dr[1], x.d)}));
        }
        outE.push({eo: x.eoN, dr: x.drN, htr: x.t.htr, score: x.score, steps: [...steps, ...x.t.steps]});
    }

    // ---- non-EDH: Slice EO → RZP-Xs → DR-Xs → DR(スライス修正) → HTR → finish
    const xdr = [];
    const memo = new Map();
    // side の手を k 手、反対側の手を q 手決めた盤面と、sEO が成り立つか
    const stateOf = (side, k, q) => {
        const key = side[0]+k+","+q;
        let x = memo.get(key);
        if (!x) {
            const S = side=="normal" ? sol : inv, O = side=="normal" ? inv : sol;
            const cube = xdSideCube(side, scramble, S.slice(0, k), O.slice(0, q));
            x = {cube, mask: {}, good: {}};
            for (const a of XD_AXES) { x.mask[a] = X.cbMask[X.readCb(cube.C, a)]; x.good[a] = X.eoGood[a][X.readW(cube.C, a)]; }
            memo.set(key, x);
        }
        return x;
    };
    const sOK = (side, k, q, c, e, mis) => {
        const x = stateOf(side, k, q), g = x.good[e] & x.mask[c];
        return mis ? g==0 : g==x.mask[c];
    };
    for (const side of ["normal", "inverse"]) {
        const S = side=="normal" ? sol : inv, O = side=="normal" ? inv : sol;
        const other = side=="normal" ? "inverse" : "normal";
        for (let p=0; p<n; p++) {
            const T = S.slice(0, n-p), pre = O.slice(0, p);
            const cubes = [], cb = {}, tw = {};
            for (const c of XD_AXES) { cb[c] = []; tw[c] = []; }
            const good = {};
            for (const e of XD_AXES) good[e] = [];
            for (let k=0; k<=T.length; k++) {
                const cube = stateOf(side, k, p).cube;
                cubes.push(cube);
                for (const c of XD_AXES) { cb[c].push(X.readCb(cube.C, c)); tw[c].push(X.readTw(cube.C, c)); }
                for (const e of XD_AXES) good[e].push(X.eoGood[e][X.readW(cube.C, e)]);
            }
            // side の手 T[0..k)、反対側の手 q 手まで進んだ所の、残りの区間
            const mid = (k, q) => side=="normal" ? [k, n-p-q] : [p+q, n-k];
            for (const c of XD_AXES) for (const P of XD_AXES) for (let k2=0; k2<=T.length; k2++) {
                const at = k => tw[c][k]==X.twT[P] && cb[c][k]==X.cbT[P];
                if (!at(k2) || k2>0 && at(k2-1)) continue;
                const C2 = cubes[k2];
                const fe = X.countFE(C2.C, c, P);
                const isDR = C2.drBadCorner(c)==0 && C2.drBadEdge(c)==0 && good[X.drEOAxis[c]][k2]==4095;
                // スライス修正: 残りが DR の手だけになる所まで
                const ends = [];
                const isD = (m, d) => m[1]=="2" || XD_FACE_AXIS[m[0]]==d;
                let k3 = T.length;
                while (k3>k2 && isD(T[k3-1], c)) k3--;
                ends.push({fixSide: side, d: c, fix: T.slice(k2, k3), end: mid(k3, 0)});
                if (!isDR) {
                    const rest = O.slice(p, n-k2);
                    let q = rest.length;
                    while (q>0 && isD(rest[q-1], P)) q--;
                    if (q>0) ends.push({fixSide: other, d: P, fix: rest.slice(0, q), end: mid(k2, q)});
                }
                // sEO: DR-Xs と同じ側で、崩さずに DR-Xs まで来ている所
                const heads = [];
                for (const e of XD_AXES) for (const mis of [false, true]) {
                    if (sOK(side, k2, p, c, e, mis)) {
                        let k1 = k2;
                        while (k1>0 && sOK(side, k1-1, p, c, e, mis)) k1--;
                        heads.push({e, mis, side, eoN: p+k1, seo: T.slice(0, k1), pre, mid: T.slice(k1, k2), xsPart: null, C1: cubes[k1]});
                    }
                    // RZP-Xs のあとに NISS: 反対側で sEO と RZP-Xs を済ませ、こちら側で DR-Xs(P が c 軸のとき)
                    if (P==c && p>0) for (let kx=0; kx<k2; kx++) {
                        if (!sOK(other, p, kx, c, e, mis)) continue;
                        let k1 = p;
                        while (k1>0 && sOK(other, k1-1, kx, c, e, mis)) k1--;
                        heads.push({e, mis, side: other, eoN: kx+k1, seo: pre.slice(0, k1), pre: T.slice(0, kx), mid: pre.slice(k1), xsPart: T.slice(kx, k2), C1: stateOf(other, k1, kx).cube});
                    }
                }
                for (const h of heads) for (const x of ends) {
                    const {fix, d} = x;
                    if (fix.length>8) continue;
                    // EO が設定の最大手数までに揃っている形は EDH(探索と同じ決め方)
                    if (xdEDHFindable(X, cubes[0].C, [...T.slice(0, k2), ...(x.fixSide==side ? fix : [])], c, Math.min(k2, eoMax-p))) continue;
                    const xs = xdPairCount(fix);
                    const kind = fe==8 && xs==2 ? "pseudo" : (h.e==d ? "wrong" : (xs==0 ? "eofree" : "fe"));
                    // スライスを使わずに DR へ直す形は、短いものだけ EO-free と見る
                    if (xs==0 && fix.length>0 && (kind!="eofree" || fix.length>5)) continue;
                    const t = tail(x.end, d), drN = x.end[0]+n-x.end[1];
                    xdr.push({score: h.eoN+drN+t.htr+(kind=="wrong" ? 1 : kind=="eofree" ? 2 : 0)+(h.xsPart ? 1 : 0)+Math.max(0, fix.length-2*xs)*.5, h, xsSide: side, k: k2+p, c, P, fe, xs, kind, fix, x, t, drN, d, cube2: C2});
                }
            }
        }
    }
    xdr.sort((x, y) => x.score-y.score || x.k-y.k);
    const outX = [], kinds = new Set();
    for (const x of xdr) {
        if (outX.length>=3) break;
        if (kinds.has(x.kind)) continue;             // 種類ごとに1つ
        kinds.add(x.kind);
        const h = x.h, path = h.xsPart ? [...h.mid, ...h.xsPart] : h.mid;
        const base = {rzpMaxDepth: 99, rzpDRMs: null};
        const split = (cb1, ph, trig, known) => xdChooseRZPSplit(cb1, ph, x.c, h.e, x.P, 0,
            {...base, restrictTrigger: trig, ...(known ? {rzpDRMs: Object.keys(XDR_TRIGGERS).filter(k => k!="other")} : {})});
        let sp;
        if (h.xsPart) {
            // RZP-Xs は NISS の所まで
            const end = xdSideCube(h.side, scramble, [...h.seo, ...h.mid], h.pre), drm = xdDRM(end.C, x.c, x.P);
            const keys = Object.keys(XDR_TRIGGERS).filter(k => k.split("_")[0]==drm);
            sp = {r: h.mid.length, drm, trigger: keys.length>0 && drm!="0e0c" ? xdTriggerOK(h.xsPart, drm, keys, x.P, h.e) : null};
        } else {
            sp = split(h.C1.C, path, true, false) || split(h.C1.C, path, false, true) || {r: 0, drm: xdDRM(h.C1.C, x.c, x.P), trigger: null};
        }
        const r = {
            side: h.side, xsSide: x.xsSide, seoId: "opt", c: x.c, e: h.e, mis: h.mis, kind: x.kind, P: x.P, fe: x.fe, xs: x.xs,
            seo: h.seo, pre: h.pre, rzpMoves: path.slice(0, sp.r), rzpDRM: sp.drm, trigger: sp.trigger || null,
            xsMoves: path.slice(sp.r), fix: x.fix, fixSide: x.x.fixSide, total: x.drN,
        };
        r.rzpReal = xdRealDRM(scramble, r);
        r.xsCase = xdCornerCase(x.cube2.C, x.c, x.P);
        outX.push({kind: x.kind, eo: h.eoN, dr: x.drN, htr: x.t.htr, score: x.score, route: r, info: drInfo(x.x.end[0], x.x.end[1], x.d), steps: x.t.steps});
    }
    return {edh: outE, xdr: outX};
}

onmessage = e => {
    const data = e.data;
    if (data.tool) {
        // 道具(同値変形・EO の見逃しチェック)。探索とは別のワーカーで動かす
        let result;
        try {
            if (data.tool=="variants") result = seqVariants(data.moves, data.axis, data.ignoreE, data.pre, data.post);
            if (data.tool=="insert") result = insertFinder(data.scramble, data.normal, data.inverse);
            if (data.tool=="interpret") result = data.list.map(x => interpretSolution(data.scramble, x, data.eoMax));
            if (data.tool=="eo") {
                result = eoCheckList(data.scramble, data.maxDepth);
                result.checked = data.list.map(x => eoAxesOf(data.scramble, x.normal, x.inverse));
            }
        } catch (err) {
            result = {error: String(err)};
        }
        postMessage({type: "tool", tool: data.tool, seq: data.seq, result});
        return;
    }
    if (data.ProbSetting) {
        probSetting = data.ProbSetting;
    }
    onlyXDR = !!data.OnlyXDR;
    DEEP_TRIED = new Map();
    HTR_BREAKING = !!data.HTRBreaking;
    const deepBudget = +data.DeepBudget || 0;
    finishLog = onlyXDR ? null : [];

    const eos = searchEO(data.scramble, data.EOMaxDepth, data.EONiss, data.EOMaxNumber);
    if (!onlyXDR) {
        try { post({type: "eo_equiv", equiv: eoEquivalence(eos)}); } catch (err) {}
    }
    let rzps = [];
    if (onlyXDR) {
        // EDH は別のワーカーが探す
    } else if (data.RZPUse) {
        rzps = searchRZP(data.scramble, eos, data.RZPMaxDepth, data.RZPNiss, data.RZPMaxNumber, data.SpecialRZPTypes, data.ProbFilter, false, rzpStepOf(data));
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

    // 広域探索: 件数の上限の外と、1手深い所まで。画面には最短に近いものだけを足す
    const known = {eo: new Map(eos.map(e => [routeText(e), e])), rzp: new Map(rzps.map(r => [routeText(r), r])),
        shown: new Set([...eos.map(e => e.id), ...rzps.map(r => "r"+r.id)]), finishes: finishLog};
    if (!onlyXDR && BEYOND_LEVELS[data.WideLevel]) {
        post({type: "wide_start"});
        flushPost();
        const r = wideSearch(data.scramble, data, known);
        post({type: "wide_end", ...r});
        flushPost();
    }

    // Double Slice などのインサート探索
    if (!onlyXDR && deepBudget>0 && finishLog.length>0) {
        post({type: "deep_start"});
        flushPost();
        const r = deepRun(data.scramble, finishLog, deepBudget, data.MoveFilter, known);
        post({type: "deep_end", ...r});
    }
    // 設定より深い所は最後に裏で調べる。ルートは出さず、もっと短い解があるかだけを知らせる
    if (!onlyXDR && BEYOND_LEVELS[data.WideLevel]) {
        post({type: "beyond_start"});
        flushPost();
        post({type: "beyond_end", ...beyondSearch(data.scramble, data, known, data.WideLevel)});
    }
    finishLog = null;

    // DR-fe / wrong-axis / pseudo DR (EDH 以外のルート)
    if (data.XDR && data.XDR.use) {
        post({type: "xdr_start"});
        flushPost();
        const wide = +data.WideLevel || 0;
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
            deepPool: 600,          // 一覧に入らなかった DR のうち、インサート探索を掛ける件数
            deepGap: 2,             // DR の手数 + finish の下限 が、最短 + deepGap 手までのもの
            postCands: 1500,        // 種類ごとに finish を調べる候補の数(DR の短い順)
            timeLimit: 15000,
            deepBudget: Math.min(deepBudget, 8000),
            // 広域探索: 手数は設定のまま、調べる件数と時間だけを増やす
            ...(wide>=1 ? {seoMaxNumber: 1500} : {}),
            ...(wide>=2 ? {postTimeLimit: 8000, deepPool: 1500, altPerLeaf: 20000, switchStarts: 200, switchPerStart: 40} : {}),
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