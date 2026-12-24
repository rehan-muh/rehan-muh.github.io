// Viewer and editor for the Indic alignments (data/*.json, written by
// causal/publish_indic.py in the word-position project).
//
// One sheet is loaded at a time. Edits go straight to Google Sheets through the web app
// named in config.js, which also returns every saved edit, so all readers see them. With
// no web app set, or no passphrase given, the page is read-only.
//
// A row holds two strings, cell for cell: "k a r [a t i] · ·" over "k a r [- - -] [n aː]".
// · under a reflex segment: the reflex added it. -: lost. Square brackets: morphology.
// A number after a bracket says which morpheme it is: "k a r [a t i]1 · ·" over
// "k a r [- - -]1 [n aː]2". Within a cognate set the same number is the same morpheme. A
// bracket with no number is morphology that nobody has numbered yet. A column is in brackets in
// both strings or in neither, but the numbers can differ: "[n u]1" over "[t i]2" is an ending
// of the reflex that stands under another ending of the ancestor.
// = and => in the reflex: merged into the segment to the left or right. ~x and ^: x moved.
// =x and =>x in an added column: x and the segment to its left or right continue one ancestor
// segment that became two (r̩ > r i).
// Data of 16 November 2026: these marks are in the rows (causal/indic_marks.py). A geminate
// that has something of both members of its cluster (kṣ > cch) is marked as merged too.
// ṣṇ > ṇh (kṛṣṇa > kaṇha) is marked as h moved from the sibilant to after the nasal.
(function () {
  const GAP = "-", ADDED = "·", CHECK = "|#checked:", PROBLEM = "|#problem";

  // a cell's morph: false, or the number of its morpheme, or true for morphology with no number
  function parseCells(text) {
    const out = [];
    let from = -1;                       // the first cell of the bracket that is open, if any
    String(text).split(" ").forEach((token) => {
      if (!token) return;
      const shut = /\]([0-9]*)$/.exec(token);
      if (token[0] === "[" && from < 0) from = out.length;
      let bare = token.replace(/^\[/, "").replace(/\][0-9]*$/, "");
      const seam = bare.length > 1 && bare[0] === "+";
      if (seam) bare = bare.slice(1);
      out.push({ seg: bare, morph: from >= 0, seam });
      if (!shut) return;
      // the number stands at the end of the bracket and holds for all of it
      if (from >= 0 && +shut[1]) for (let k = from; k < out.length; k++) out[k].morph = +shut[1];
      from = -1;
    });
    return out;
  }
  const numberOf = (morph) => (typeof morph === "number" ? String(morph) : "");
  // neighbors share a bracket only if they are the same morpheme
  function renderCells(cells) {
    return cells.map((c, n) => {
      const opens = c.morph && (n === 0 || cells[n - 1].morph !== c.morph);
      const shuts = c.morph && (n === cells.length - 1 || cells[n + 1].morph !== c.morph);
      return `${opens ? "[" : ""}${c.seam ? "+" : ""}${c.seg}${shuts ? "]" + numberOf(c.morph) : ""}`;
    }).join(" ");
  }
  // [{top, bottom, morph}] for a pair, from its two strings. `morph` is the column's mark and the
  // ancestor's morpheme; `own` is there only if the reflex segment is of another morpheme
  function parsePair(anc, ref) {
    const top = parseCells(anc), bottom = parseCells(ref);
    return top.map((c, i) => {
      const cell = { top: c.seg, bottom: bottom[i] ? bottom[i].seg : GAP, morph: c.morph, seam: c.seam };
      const own = c.morph && bottom[i] ? bottom[i].morph : false;
      if (own && own !== c.morph && cell.bottom !== GAP) cell.own = own;
      return cell;
    });
  }
  // the morpheme of the reflex segment: its own, or else the ancestor's
  const reflexMorph = (c) => (c.morph && c.own && c.bottom !== GAP ? c.own : c.morph);
  function setOwn(cell, morph) {
    if (cell.morph && numberOf(morph) && morph !== cell.morph) cell.own = morph;
    else delete cell.own;
  }
  const sameMorph = (a, b) => a.morph === b.morph && reflexMorph(a) === reflexMorph(b);
  function renderPair(cells) {
    return [renderCells(cells.map((c) => ({ seg: c.top, morph: c.morph, seam: c.seam }))),
            renderCells(cells.map((c) => ({ seg: c.bottom, morph: reflexMorph(c) })))];
  }
  // ------------------------------------------------------------- geminates
  // A geminate is one long segment, kː or kʰː: the rows are published so, and an edit saved
  // before 9 November 2026 in two cells (k k) is shown so too. The same rules as long_text in
  // causal/indic_conventions.py of the word-position project.
  const LONG = "ː", VOWELS = "aeiouyæøœɛɔəɐɨʉɯɑɒʌɪʊɤɵɘɜɞɿʅɚ";
  const NASALS = new Set(["m", "n", "ɳ", "ŋ", "ɲ"]);
  const OPENERS = new Set([...NASALS, "r", "l", "ɾ", "ɭ", "ɽ", "ɹ", "ɻ", "ʋ", "v", "w", "j", "y"]);
  const bareSeg = (t) => (t.length > 1 && t[0] === "+" ? t.slice(1) : t);
  const seamed = (t) => t.length > 1 && t[0] === "+";
  const untied = (t) => t.replace(/[͜͡]/g, "");
  function isVowel(t) {
    const d = t.normalize("NFD");
    const letters = [...d].filter((ch) => VOWELS.includes(ch));
    if (!letters.length) return false;
    // a lone non-syllabic vowel (u̯) is a glide
    return !(letters.length === 1 && d.includes("̯") && !/[jwɥ]/.test(d));
  }
  // Marks in the reflex string (causal/indic_marks.py of the word-position project):
  //   =  =>   the ancestor segment above is merged into the reflex segment to the left (=) or
  //           to the right (=>): a coalescence, not a loss
  //   ~x      x continues the ancestor segment above and is spoken where the row has ^
  //   ^       in an added column: the ~ segment is spoken here (~1x and ^1 where a row has two)
  //   =x =>x  in an added column: x and the reflex segment to its left (=x) or right (=>x) continue
  //           one ancestor segment, which became two: a split, the opposite of a merger
  const isMerged = (t) => t === "=" || t === "=>";
  const splitOf = (t) => { const m = isMerged(t) ? null : /^=(>?)(.+)$/.exec(String(t)); return m ? { right: m[1] === ">", seg: m[2] } : null; };
  const movedOf = (t) => { const m = /^~([0-9]*)(.+)$/.exec(String(t)); return m ? { n: m[1], seg: m[2] } : null; };
  const landOf = (t) => { const s = String(t); return s[0] === "^" && /^[0-9]*$/.test(s.slice(1)) ? { n: s.slice(1) } : null; };
  const isMark = (t) => isMerged(t) || !!movedOf(t) || !!landOf(t) || !!splitOf(t);
  // languages written in early Brahmi or Kharoshthi, which do not write double consonants
  const NO_GEMINATES = /^(Ashokan Prakrit|Gandhari|Kharoshthi Inscriptions|Niya Prakrit)/;
  const isConsonant = (t) => t !== "-" && t !== "·" && t !== "" && !isMark(t) && !isVowel(t);
  // kʰː > k: without length, aspiration and diacritics
  const baseOf = (t) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[ʰʱːˑ]/g, "");
  function geminate(x, y) {
    x = bareSeg(x); y = bareSeg(y);
    if (!isConsonant(x) || !isConsonant(y) || x.includes(LONG) || y.includes(LONG)) return null;
    const px = untied(x), py = untied(y);
    return px === py || py === `${px}ʰ` || py === `${px}ʱ` ? y + LONG : null;
  }
  // a cluster that came out as a geminate has it under its first member, unless a nasal,
  // liquid or glide opens the cluster, or a nasal geminate meets a nasal second member (jñ > nn)
  function underSecond(a, b, g) {
    const fa = baseOf(bareSeg(a)), fb = baseOf(bareSeg(b)), fg = baseOf(g);
    return (OPENERS.has(fa) && fa !== fg) || (NASALS.has(fg) && NASALS.has(fb) && !NASALS.has(fa));
  }
  function longPair(anc, ref) {
    const top = parseCells(anc), bottom = parseCells(ref);
    if (top.length !== bottom.length) return [anc, ref];
    const cols = top.map((c, i) => ({ a: (c.seam ? "+" : "") + c.seg, am: c.morph, x: bottom[i].seg, xm: bottom[i].morph }));
    // the ancestor's geminates, right to left: the two halves and what stands between and
    // under them become one column (a second reflex consonant goes in a column before it)
    const ranks = cols.reduce((acc, c, i) => (c.a !== "·" ? acc.concat(i) : acc), []);
    for (let r = ranks.length - 2; r >= 0; r--) {
      const i = ranks[r], j = ranks[r + 1], A = cols[i].a, B = cols[j].a;
      const g = seamed(B) ? null : geminate(A, B);
      if (!g || cols[i].am !== cols[j].am) continue;
      // what stands under the two halves is one morpheme, or they stay two columns
      const under = new Set(cols.slice(i, j + 1).map((c) => numberOf(c.xm)));
      if (under.size > 1) continue;
      const morph = cols[i].am, top0 = (seamed(A) ? "+" : "") + g, low = numberOf(cols[i].xm) ? cols[i].xm : morph;
      const cell = (a, x) => ({ a, am: morph, x, xm: low });
      const segs = cols.slice(i, j + 1).map((c) => c.x).filter((s) => s !== "-");
      if (segs.some(isMark)) continue;
      let fresh;
      if (!segs.length) fresh = [cell(top0, "-")];
      else if (segs.length === 1) fresh = [cell(top0, segs[0])];
      else if (segs.length === 2 && geminate(segs[0], segs[1])) fresh = [cell(top0, geminate(segs[0], segs[1]))];
      else {
        let at = 0;
        segs.forEach((s, n) => { if (isConsonant(s)) at = n; });
        fresh = segs.slice(0, at).map((s) => cell("·", s)).concat([cell(top0, segs[at])], segs.slice(at + 1).map((s) => cell("·", s)));
      }
      cols.splice(i, j - i + 1, ...fresh);
    }
    // then the reflex's: two cells of one consonant become one
    let k = 0;
    while (k + 1 < cols.length) {
      const c = cols[k], d = cols[k + 1];
      const g = seamed(d.a) || c.am !== d.am || c.xm !== d.xm ? null : geminate(c.x, d.x);
      if (!g) { k++; continue; }
      if (c.a === "·" || d.a === "·") {
        (c.a === "·" ? d : c).x = g;
        cols.splice(c.a !== "·" ? k + 1 : k, 1);
        k++;
        continue;
      }
      const ca = isConsonant(bareSeg(c.a)), cb = isConsonant(bareSeg(d.a));
      if (!ca && !cb) { k++; continue; }
      const second = ca && cb ? underSecond(c.a, d.a, g) : cb;
      [c.x, d.x] = second ? ["-", g] : [g, "-"];
      k += 2;
    }
    return [renderCells(cols.map((c) => ({ seg: bareSeg(c.a), morph: c.am, seam: seamed(c.a) }))),
            renderCells(cols.map((c) => ({ seg: c.x, morph: c.xm })))];
  }
  const clean = (v) => {
    const s = String(v).normalize("NFC").trim();
    if (s === "" || s === "–" || s === "—") return GAP;
    // a Latin g is the IPA ɡ (seven saves had it, 2026-11-09)
    const t = s.replace(/\s+/g, "").replace(/g/g, "ɡ");
    // a doubled consonant typed in one cell is one long segment: tt > tː, kkʰ > kʰː
    const twice = t.match(/^(.+?)\1([ʰʱ]?)$/u);
    return twice && isConsonant(twice[1]) && !twice[1].includes(LONG) && !/[[\]+·-]/.test(twice[1])
      ? twice[1] + twice[2] + LONG : t;
  };
  // the number a reflex segment has of its own under an ancestor segment, or false
  const ownNumber = (cell) => (numberOf(cell.own) && reflexMorph(cell) === cell.own ? cell.own : false);
  // indices of the cells that hold an ancestor segment
  const rankList = (cells) => cells.reduce((a, c, i) => (c.top !== ADDED ? a.concat(i) : a), []);
  // The added columns of a place (the cells before ancestor segment p, or after the word) are
  // shared by the rows of a set by number: the second added column of a place is the same
  // column in every row. A row with no segment in a column that a later segment of the place
  // needs holds a placeholder there, · over -, so no segment slides into another column.
  const filler = () => ({ top: ADDED, bottom: GAP, morph: false, seam: false });
  const isFiller = (c) => !!c && c.top === ADDED && c.bottom === GAP;
  // cells by slot: added[p] are the cells the reflex has where the ancestor has a gap, before
  // ancestor segment p (the last entry is after the word); rank[p] is that segment's cell
  function layoutOf(cells) {
    const added = [[]], rank = [];
    cells.forEach((cell, i) => {
      if (cell.top === ADDED) added[added.length - 1].push(i);
      else { rank.push(i); added.push([]); }
    });
    return { added, rank };
  }
  // where a new cell of slot p goes: after the slot's added cells
  const slotEnd = (cells, p) => { const r = rankList(cells); return p < r.length ? r[p] : cells.length; };
  // the row's added columns of place p made at least n wide, with placeholders
  function pad(cells, p, n) {
    const { added } = layoutOf(cells);
    if (p < 0 || p >= added.length || added[p].length >= n) return;
    cells.splice(slotEnd(cells, p), 0, ...Array.from({ length: n - added[p].length }, filler));
  }
  // placeholders after the last segment of a place hold no column open, and go
  function tidy(cells) {
    for (let i = cells.length - 1; i >= 0; i--) {
      if (isFiller(cells[i]) && (i === cells.length - 1 || cells[i + 1].top !== ADDED)) cells.splice(i, 1);
    }
  }
  // the ancestor's k-th segment taken out of one row: a reflex segment that stood under it
  // stays, in a column of its own (the ancestor has a gap there). The column goes if no row
  // of the set has a segment in it (keep false; one row alone: if it has none). `width` is how
  // many added columns the set has before it, so that what follows keeps its columns in
  // every row.
  function deleteAncestor(cells, k, width, keep) {
    const ranks = rankList(cells);
    if (k < 0 || k >= ranks.length) return "That segment is not in this row.";
    if (ranks.length < 2) return "The ancestor would have no segment left.";
    pad(cells, k, width || 0);
    const now = rankList(cells), i = now[k], cell = cells[i];
    if (cell.seam && k + 1 < now.length) cells[now[k + 1]].seam = true;
    if (keep === undefined ? cell.bottom === GAP : !keep) cells.splice(i, 1);
    else cells[i] = { top: ADDED, bottom: cell.bottom, morph: ownNumber(cell), seam: false };
    tidy(cells);
    return "";
  }
  // a segment added to the ancestor of one row, before its segment `pos` (after the last one
  // when pos is the number of segments), with a gap under it: the reflex is typed in, or an
  // added segment beside it is moved in with the gap tool
  function insertAncestor(cells, pos, seg) {
    const ranks = rankList(cells);
    if (pos < 0 || pos > ranks.length) return "That place is not in this row.";
    const token = clean(seg);
    if (token === GAP || token === ADDED || /[[\]+]/.test(token)) return "Type the segment to add, in IPA.";
    const at = pos < ranks.length ? ranks[pos] : ranks[ranks.length - 1] + 1;
    cells.splice(at, 0, { top: token, bottom: GAP, morph: false, seam: false });
    return "";
  }
  // a reflex segment typed into column n of slot p, where this row has none: it goes in that
  // very column, with placeholders before it if the row has fewer columns there
  function insertReflex(cells, p, n, seg, morph) {
    const { added } = layoutOf(cells);
    if (p < 0 || p >= added.length) return "That place is not in this row.";
    const token = clean(seg);
    if (n < added[p].length && !isFiller(cells[added[p][n]])) return "This row has a segment there already; change it instead.";
    if (token === GAP || token === ADDED || /[[\]+]/.test(token)) return "Type the segment, in IPA.";
    if (n < added[p].length) {
      Object.assign(cells[added[p][n]], { bottom: token, morph: !!morph });
      return "";
    }
    pad(cells, p, n);
    cells.splice(slotEnd(cells, p), 0, { top: ADDED, bottom: token, morph: !!morph, seam: false });
    return "";
  }
  // an ancestor segment put into gap column n of slot p: a reflex segment this row has in
  // that column stands under it; a row with none there gets a gap
  function ancestorIntoColumn(cells, p, n, seg) {
    const { added } = layoutOf(cells);
    if (p < 0 || p >= added.length) return "That place is not in this row.";
    const token = clean(seg);
    if (token === GAP || token === ADDED || /[[\]+]/.test(token)) return "Type the segment to add, in IPA.";
    if (n < added[p].length) {
      const i = added[p][n];
      cells[i] = { top: token, bottom: cells[i].bottom, morph: false, seam: false };
    } else {
      cells.splice(slotEnd(cells, p), 0, { top: token, bottom: GAP, morph: false, seam: false });
    }
    tidy(cells);
    return "";
  }
  // a whole column deleted from one row: an ancestor segment with whatever stands under it
  // ("rank", p; `width` as in deleteAncestor), or the row's cell in column n of slot p
  // ("added"), the same column in every row, so the columns after it all move up by one
  function deleteColumn(cells, kind, p, n, width) {
    if (kind === "rank") {
      const ranks = rankList(cells);
      if (p < 0 || p >= ranks.length) return "That segment is not in this row.";
      if (ranks.length < 2) return "The ancestor would have no segment left.";
      pad(cells, p, width || 0);
      const now = rankList(cells);
      if (cells[now[p]].seam && p + 1 < now.length) cells[now[p + 1]].seam = true;
      cells.splice(now[p], 1);
      tidy(cells);
      return "";
    }
    const { added } = layoutOf(cells);
    if (p < 0 || p >= added.length) return "That place is not in this row.";
    if (n < added[p].length) cells.splice(added[p][n], 1);
    tidy(cells);
    return "";
  }
  // the ancestor's k-th segment marked as morphology in one row (`morph`: the number of the
  // morpheme), or not (false). The reflex segment under it goes with it, unless it has a number
  // of its own: that stays, and holds the column in brackets
  function markAncestor(cells, k, morph) {
    const ranks = rankList(cells);
    if (k < 0 || k >= ranks.length) return "That segment is not in this row.";
    const cell = cells[ranks[k]], own = ownNumber(cell);
    cell.morph = morph || !!own;
    setOwn(cell, own);
    return "";
  }
  // the morpheme of the segment in cell i of one row: the reflex's, or, where the reflex has
  // lost the segment, the ancestor's in this row. Given the number it has already, it goes back
  // to the ancestor's number, or, if the ancestor has no other number, the mark is taken away
  function markCell(cells, i, number) {
    const cell = cells[i];
    if (cell.top === ADDED || cell.bottom === GAP) {
      cell.morph = cell.morph === number ? false : number;
      delete cell.own;
    } else if (!cell.morph || reflexMorph(cell) !== number) {
      cell.morph = cell.morph || true;
      setOwn(cell, number);
    } else if (cell.own && numberOf(cell.morph)) {
      delete cell.own;
    } else {
      cell.morph = false;
      delete cell.own;
    }
  }
  // the number typed beside the segment in cell i of one row; 0 takes the number away and leaves
  // the mark. A reflex segment without a number of its own has the ancestor's
  function numberCell(cells, i, number) {
    const cell = cells[i];
    if (cell.top === ADDED || cell.bottom === GAP) {
      cell.morph = number || true;
      delete cell.own;
    } else {
      cell.morph = cell.morph || true;
      setOwn(cell, number || false);
    }
  }
  // the compound seam (the heavy line) before the ancestor's k-th segment put in or taken out
  function setSeam(cells, k, on) {
    const ranks = rankList(cells);
    if (k < 0 || k >= ranks.length) return "That segment is not in this row.";
    if (on && k === 0) return "A compound boundary goes between two segments of the ancestor.";
    cells[ranks[k]].seam = !!on;
    return "";
  }
  // the ancestor's k-th segment changed in one row; emptied, it is taken out (deleteAncestor,
  // with its width and keep)
  function renameAncestor(cells, k, seg, width, keep) {
    const ranks = rankList(cells);
    if (k < 0 || k >= ranks.length) return "That segment is not in this row.";
    const token = clean(seg);
    if (token === GAP) return deleteAncestor(cells, k, width, keep);
    if (token === ADDED || /[[\]+]/.test(token)) return "Type the segment in IPA.";
    cells[ranks[k]].top = token;
    return "";
  }
  // a reflex segment moved within its row, from cell i to a target: {kind: "rank", p}, the
  // gap under ancestor segment p, or {kind: "added", p, n}, column n of the gap columns before
  // ancestor segment p (the last p is after the word). It goes into that very cell, which
  // must be empty in this row; the cell it left is emptied, and no other segment moves.
  function moveReflex(cells, i, target) {
    const src = cells[i];
    if (!src || src.bottom === GAP) return "There is no segment there to move.";
    const seg = src.bottom, morph = src.top === ADDED ? src.morph : ownNumber(src);
    const take = () => { src.bottom = GAP; if (src.top === ADDED) src.morph = false; delete src.own; };
    if (target.kind === "rank") {
      const ranks = rankList(cells);
      if (target.p < 0 || target.p >= ranks.length) return "That place is not in this row.";
      const dest = cells[ranks[target.p]];
      if (dest === src) return "";
      if (dest.bottom !== GAP) return `${dest.top} has ${dest.bottom} under it already. Drop the segment on an empty cell, or add a column with +.`;
      take();
      dest.bottom = seg;
      setOwn(dest, morph);
      tidy(cells);
      return "";
    }
    const { added } = layoutOf(cells);
    const { p, n } = target;
    if (p < 0 || p >= added.length) return "That place is not in this row.";
    if (n < added[p].length) {
      const dest = cells[added[p][n]];
      if (dest === src) return "";
      if (dest.bottom !== GAP) return `This row has ${dest.bottom} in that column already. Drop the segment on an empty cell, or add a column with +.`;
      take();
      Object.assign(dest, { bottom: seg, morph });
      tidy(cells);
      return "";
    }
    take();
    pad(cells, p, n);
    cells.splice(slotEnd(cells, p), 0, { top: ADDED, bottom: seg, morph, seam: false });
    tidy(cells);
    return "";
  }
  // a reflex segment moved one column left (dir -1) or right (+1) in the table: from under
  // an ancestor segment into the gap column beside it, from there under the next ancestor
  // segment, and so on, one column at a time. `widths` are the table's gap columns per place.
  // Under an ancestor segment, a first step left goes to a new gap column if the row has a
  // segment in the last one; otherwise a segment of the row in the way stops it, so the word's
  // order is kept. {msg} on a refusal, else {msg: "", i}: the segment's cell now.
  function stepReflex(cells, i, dir, widths) {
    const src = cells[i];
    if (!src || src.bottom === GAP) return { msg: "There is no segment there to move." };
    const { added, rank } = layoutOf(cells);
    const W = (p) => Math.max((widths && widths[p]) || 0, (added[p] || []).length);
    const taken = (p, n) => n < added[p].length && !isFiller(cells[added[p][n]]);
    let p, n = null;
    if (src.top === ADDED) {
      p = added.findIndex((list) => list.includes(i));
      n = added[p].indexOf(i);
    } else {
      p = rank.indexOf(i);
    }
    let target;
    if (dir > 0) {
      if (n === null) target = { kind: "added", p: p + 1, n: 0 };
      else if (n + 1 < W(p)) target = { kind: "added", p, n: n + 1 };
      else if (p < rank.length) target = { kind: "rank", p };
      else target = { kind: "added", p, n: n + 1 };          // a new column after the word
    } else if (n === null) {
      const last = W(p) - 1;
      target = { kind: "added", p, n: last >= 0 && !taken(p, last) ? last : W(p) };
    } else if (n > 0) {
      target = { kind: "added", p, n: n - 1 };
    } else if (p > 0) {
      target = { kind: "rank", p: p - 1 };
    } else {
      return { msg: "It is at the start of the word already." };
    }
    if (target.kind === "rank") {
      const dest = cells[rank[target.p]];
      if (dest.bottom !== GAP) return { msg: `${dest.top} has ${dest.bottom} under it: move that first, or add a column with +.` };
    } else if (taken(target.p, target.n)) {
      return { msg: `${cells[added[target.p][target.n]].bottom} is in the way: move it first, or add a column with +.` };
    }
    const msg = moveReflex(cells, i, target);
    if (msg) return { msg };
    const now = layoutOf(cells);
    return { msg: "", i: target.kind === "rank" ? now.rank[target.p] : now.added[target.p][target.n] };
  }
  // the ancestor's k-th segment moved into column n of the gap columns before ancestor segment
  // p (as the table was before the move): a reflex segment the row has in that column stands
  // under it, a row with none there gets a gap; the reflex segment that stood under it stays,
  // in a column of its own (width and keep as in deleteAncestor)
  function moveAncestor(cells, k, p, n, width, keep) {
    const ranks = rankList(cells);
    if (k < 0 || k >= ranks.length) return "That segment is not in this row.";
    if (p < 0 || p > ranks.length) return "That place is not in this row.";
    const src = cells[ranks[k]];
    pad(cells, k, width || 0);
    pad(cells, p, n);
    const { added, rank } = layoutOf(cells);
    const over = n < added[p].length ? cells[added[p][n]] : null;
    const before = over ? null : (p < rank.length ? cells[rank[p]] : null);
    const now = rankList(cells);
    if (src.seam && k + 1 < now.length) cells[now[k + 1]].seam = true;
    const at = cells.indexOf(src);
    if (keep === undefined ? src.bottom === GAP : !keep) cells.splice(at, 1);
    else cells[at] = { top: ADDED, bottom: src.bottom, morph: ownNumber(src), seam: false };
    if (over) {
      const suffix = over.morph;
      Object.assign(over, { top: src.top, morph: src.morph, seam: false });
      setOwn(over, suffix);
    } else {
      // into the place just before itself: the new cell goes where it was, before what stood under it
      const where = before === src ? at : before ? cells.indexOf(before) : cells.length;
      cells.splice(where, 0, { top: src.top, bottom: GAP, morph: src.morph, seam: false });
    }
    tidy(cells);
    return "";
  }

  if (typeof document === "undefined") {
    module.exports = { parseCells, renderCells, parsePair, renderPair, clean, longPair, rankList, deleteAncestor, markAncestor,
                       insertAncestor, layoutOf, insertReflex, ancestorIntoColumn, deleteColumn,
                       renameAncestor, moveReflex, moveAncestor, pad, tidy, isFiller, setSeam, stepReflex, markCell, numberCell, reflexMorph };
    return;
  }

  const BASE = document.currentScript.src.replace(/viewer\.js.*$/, "data/");
  const ENDPOINT = (window.INDIC_CONFIG && window.INDIC_CONFIG.endpoint) || "";
  const STORE = "indic-alignments-v1";
  const PAGE = 25, ROWS = 300;
  const KEEPS_CHECKED = ["edited", "uncertain", "learned", "again", "marks"];
  // rows whose alignment was automatically repaired on the Changes tab, to be looked at again
  const REPAIRER = "automatically";
  const LEARNED = "probable learned form";
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const fold = (s) => String(s).normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/ʰ/g, "h").toLowerCase();
  const num = (n) => Number(n).toLocaleString("en-US");

  let INDEX = [], current = null, SETS = [], hits = [], shown = 0, wait = null;
  let ATT = { where: {}, cited: {}, heads: {}, notes: [] };
  // where and when, as a short note with its basis on hover
  const attHTML = (e, cls) => {
    if (!e) return "";
    const text = [e[0], e[1]].filter(Boolean).join(", ");
    return text ? ` <span class="${cls} att" title="${esc(ATT.notes[e[2]] || "")}">${esc(text)}</span>` : "";
  };
  let editing = false, brush = false, gapping = false, changes = {}, links = {};
  // morphology mode marks with this number; the palette offers at least nine
  let morpheme = 1, offered = 9;
  let identity = { editor: "", pass: "" }, queue = [], sending = false;
  const pairs = new Map();

  function remember() {
    try { localStorage.setItem(STORE, JSON.stringify({ editor: identity.editor, pass: identity.pass, queue })); } catch (e) { /* page still works */ }
  }
  function recall() {
    try {
      const v = JSON.parse(localStorage.getItem(STORE)) || {};
      identity = { editor: v.editor || "", pass: v.pass || "" };
      queue = v.queue || [];
    } catch (e) { queue = []; }
  }

  async function post(body) {
    const r = await fetch(ENDPOINT, { method: "POST", body: JSON.stringify(body) });
    if (!r.ok) throw new Error(`${r.status}`);
    return r.json();
  }
  function say(text, bad) {
    const el = $("ia-saved");
    el.textContent = text;
    el.classList.toggle("bad", !!bad);
  }
  async function flush() {
    if (sending || !queue.length) return;
    sending = true;
    while (queue.length) {
      say(queue.length === 1 ? "Saving…" : `Saving ${queue.length} pairs…`);
      // the item sent is taken off the queue by identity: an edit to the same pair made while
      // it was on its way has replaced it in the queue, and must still be sent after it
      const item = queue[0];
      try {
        const res = await post({ ...item, action: "save", pass: identity.pass, editor: identity.editor });
        if (!res.ok) throw new Error(res.error || "refused");
        queue = queue.filter((q) => q !== item);
        const key = `${item.sheet}\t${item.key}`;
        const newer = queue.some((q) => q.sheet === item.sheet && q.key === item.key);
        if (!newer && item.clear) delete changes[key];
        else if (!newer) changes[key] = { ...item, saved: res.saved, editor: identity.editor };
        remember();
        say(`Saved to Google Sheets at ${new Date().toTimeString().slice(0, 5)}`);
      } catch (e) {
        sending = false;
        remember();
        say(`Not saved (${e.message}). ${queue.length} waiting; they will be sent with your next edit.`, true);
        return;
      }
    }
    sending = false;
  }

  // a check is one row on the Changes tab, keyed by the set and the person
  function checksOf(id) {
    const head = `${current.slug}\t${id}${CHECK}`;
    return Object.keys(changes).filter((k) => k.startsWith(head)).map((k) => k.slice(head.length));
  }
  function setChecks(set) {
    set.checks = checksOf(set.id);
    set.problem = changes[`${current.slug}\t${set.id}${PROBLEM}`] || null;
  }
  // a set ticked as checked is done and leaves the page, except in the views that keep it, or
  // while a row of it is to be looked at again
  function checkedAway(set, view) {
    if (view === "checked") return !set.checks.length;
    return set.checks.length > 0 && !KEEPS_CHECKED.includes(view) && !set.rows.some((p) => p.again);
  }
  function checkLabel(set) {
    return set.checks.length ? `<span class="ok">✓ checked by ${esc(set.checks.join(", "))}</span>` : "";
  }
  // one pass over the saved edits: for each sheet, the sets ticked as checked or marked as
  // problematic, the sets with a row still to be looked at again, and the rows marked uncertain.
  // A row looked at again is saved under the editor's name, so its set leaves the count with
  // its last such row.
  const emptyTally = () => ({ checked: new Set(), aside: new Set(), again: new Set(), uncertain: 0 });
  function tally() {
    const by = {};
    Object.keys(changes).forEach((k) => {
      const tab = k.indexOf("\t"), slug = k.slice(0, tab), key = k.slice(tab + 1), c = changes[k];
      const t = by[slug] || (by[slug] = emptyTally());
      if (key.includes(CHECK)) t.checked.add(key.split(CHECK)[0]);
      else if (key.endsWith(PROBLEM)) t.aside.add(key.slice(0, -PROBLEM.length));
      else {
        if (c.editor === REPAIRER) t.again.add(key.slice(0, key.lastIndexOf("|")));
        if (c.status === "uncertain") t.uncertain++;
      }
    });
    return by;
  }
  // the menu of sheets, smallest first, each with how far the checking has got; then the
  // progress over all sheets
  function fillSheets() {
    const by = tally();
    const text = (s) => {
      const t = by[s.slug] || emptyTally();
      return `${s.sheet} (${num(t.checked.size)} of ${num(s.sets)} sets checked${t.again.size ? `, ${num(t.again.size)} ${t.again.size === 1 ? "set" : "sets"} to look at again` : ""})`;
    };
    const menu = $("ia-sheet");
    if (menu.options.length === INDEX.length) INDEX.forEach((s, i) => { menu.options[i].textContent = text(s); });
    else menu.innerHTML = INDEX.map((s) => `<option value="${esc(s.slug)}">${esc(text(s))}</option>`).join("");
    if (current) menu.value = current.slug;
    drawProgress(by);
  }
  // after a save, the totals once the burst of saves is over (a set-wide change saves every row)
  let totalsWait = 0;
  function refreshTotals() {
    if (!totalsWait) totalsWait = setTimeout(() => { totalsWait = 0; fillSheets(); }, 60);
  }
  // top right: how many sets of all the sheets are checked or marked as problematic, as one bar
  function drawProgress(by) {
    const el = $("ia-progress"), total = INDEX.reduce((n, s) => n + s.sets, 0);
    if (!el || !total) return;
    let checked = 0, aside = 0, again = 0, uncertain = 0;
    const sheets = INDEX.map((s) => {
      const t = by[s.slug] || emptyTally();
      // a set both checked and marked as problematic counts as problematic
      const c = [...t.checked].filter((id) => !t.aside.has(id)).length;
      checked += c; aside += t.aside.size; again += t.again.size; uncertain += t.uncertain;
      return { s, c, a: t.aside.size };
    });
    const done = checked + aside, left = Math.max(0, total - done);
    const pct = (n, of = total) => { const v = 100 * n / of; return n && v < 0.1 ? "<0.1%" : `${v.toFixed(1)}%`; };
    const part = (cls, n, what) => (n ? `<span class="${cls}" style="width:${(100 * n / total).toFixed(3)}%" title="${what}: ${num(n)} sets, ${pct(n)}"></span>` : "");
    const plural = (n, one, many) => `${num(n)} ${n === 1 ? one : many}`;
    const open = el.querySelector("details") && el.querySelector("details").open;
    el.innerHTML =
      `<div class="ia-tally-head"><b>All sheets</b><span>${num(done)} of ${num(total)} sets · ${pct(done)}</span></div>` +
      `<div class="ia-bar" role="img" aria-label="${num(checked)} sets checked, ${num(aside)} marked as problematic, ${num(left)} to check, of ${num(total)}">` +
      part("ia-done", checked, "Checked") + part("ia-aside", aside, "Marked as problematic") +
      `<span class="ia-left" title="To check: ${num(left)} sets, ${pct(left)}"></span></div>` +
      `<p><span class="ia-pk"><span class="ia-key ia-done"></span>${num(checked)} checked</span>` +
      `<span class="ia-pk"><span class="ia-key ia-aside"></span>${num(aside)} marked as problematic</span>` +
      `<span class="ia-pk"><span class="ia-key ia-left"></span>${num(left)} to check</span></p>` +
      `<p>${plural(again, "set", "sets")} to look at again · ${plural(uncertain, "row", "rows")} uncertain</p>` +
      `<details${open ? " open" : ""}><summary>By sheet</summary><table><thead><tr><th scope="col">Sheet</th>` +
      '<th scope="col">Checked</th><th scope="col">Problematic</th><th scope="col">Sets</th></tr></thead><tbody>' +
      sheets.map(({ s, c, a }) => `<tr><td>${esc(s.sheet)}</td><td>${num(c)}</td><td>${num(a)}</td><td>${num(s.sets)}</td></tr>`).join("") +
      "</tbody></table></details>";
    el.hidden = false;
  }
  function showChecked() {
    const done = SETS.filter((s) => s.checks.length).length;
    const aside = SETS.filter((s) => s.problem).length;
    let uncertain = 0;
    SETS.forEach((s) => { uncertain += s.rows.filter((p) => p.status === "uncertain").length; });
    const again = SETS.filter((s) => s.rows.some((p) => p.again)).length;
    $("ia-done").textContent = `${num(done)} of ${num(SETS.length)} sets checked · ${num(aside)} ${aside === 1 ? "set" : "sets"} marked as problematic · ${num(uncertain)} ${uncertain === 1 ? "row" : "rows"} uncertain` +
      (again ? ` · ${num(again)} ${again === 1 ? "set" : "sets"} to look at again` : "");
  }
  function toggleCheck(set, on) {
    const name = identity.editor.replace(/\|/g, " ");
    const key = `${set.id}${CHECK}${name}`;
    const item = { sheet: current.slug, key, row: 0, anc: "", ref: "", morph: "", status: "checked", note: "" };
    if (on) changes[`${current.slug}\t${key}`] = { ...item, editor: identity.editor, saved: new Date().toISOString() };
    else { item.clear = true; delete changes[`${current.slug}\t${key}`]; }
    setChecks(set);
    queue = queue.filter((q) => !(q.sheet === item.sheet && q.key === item.key));
    queue.push(item);
    remember();
    flush();
  }

  // take a table off the page without redrawing, so the reader keeps their place
  function leave(set, section) {
    const at = hits.findIndex((h) => h.set === set);
    if (at >= 0) {
      hits.splice(at, 1);
      if (at < shown) shown--;
    }
    section.remove();
    const forms = hits.reduce((n, h) => n + h.rows.length, 0);
    $("ia-count").textContent = `${num(forms)} forms in ${num(hits.length)} sets`;
    if (!$("ia-sets").querySelector("section.set") && shown < hits.length) draw();
  }

  function toggleProblem(set, on) {
    const key = `${set.id}${PROBLEM}`;
    const item = { sheet: current.slug, key, row: 0, anc: "", ref: "", morph: "", status: "problem set", note: "" };
    if (on) changes[`${current.slug}\t${key}`] = { ...item, editor: identity.editor, saved: new Date().toISOString() };
    else { item.clear = true; delete changes[`${current.slug}\t${key}`]; }
    setChecks(set);
    queue = queue.filter((q) => !(q.sheet === item.sheet && q.key === item.key));
    queue.push(item);
    remember();
    flush();
    refreshTotals();
  }

  // rows automatically repaired and now looked at again: each is saved as it stands, under the
  // editor's name, so it is theirs and leaves "to look at again"; its note says so
  const LOOKED = "looked at again";
  function lookedAgain(set, rows, section) {
    if (!rows.length) return;
    snapshot(rows);
    rows.forEach((p) => {
      const note = String(p.note || "");
      if (!note.split("; ").includes(LOOKED)) p.note = note ? `${note}; ${LOOKED}` : LOOKED;
      save(p);
    });
    showChecked();
    say(`${rows.length} ${rows.length === 1 ? "row" : "rows"} marked as looked at again`);
    const view = $("ia-status").value;
    const gone = view === "again" ? !set.rows.some((p) => p.again) : checkedAway(set, view);
    if (section && gone) leave(set, section);
    else redrawSet(set);
  }

  function overlay(pair) {
    const c = changes[`${current.slug}\t${pair.key}`];
    pair.cells = parsePair(...(c ? longPair(c.anc, c.ref) : [pair.base[0], pair.base[1]]));
    pair.morph = c ? c.morph : pair.base[2];
    pair.status = c ? c.status : pair.base[3];
    pair.note = c ? c.note : pair.base[4];
    pair.edited = c ? `${c.editor || ""} ${String(c.saved || "").slice(0, 16)}`.trim() : "";
    pair.again = !!(c && c.editor === REPAIRER);
    pair.baseRanks = parsePair(pair.base[0], pair.base[1]).filter((c) => c.top !== ADDED);
    setRanks(pair);
  }
  function setRanks(pair) {
    pair.ranks = [];
    pair.cells.forEach((cell, i) => { if (cell.top !== ADDED) pair.ranks.push(i); });
  }
  function redraw(pair, inside) {
    const hit = hits.find((h) => h.set === pair.set);
    if (hit) inside.closest("section.set").outerHTML = box(hit);
  }
  // the cell to type in once a table has been drawn again
  function focusCell(pair, i) {
    const tr = [...$("ia-sets").querySelectorAll("tr[data-key]")].find((t) => t.dataset.key === pair.key);
    if (!tr) return;
    const inputs = [...tr.querySelectorAll("input.cell")];
    const input = inputs.find((x) => +x.dataset.i === i) ||
                  inputs.filter((x) => +x.dataset.i < i).pop() || inputs[0];
    if (input) { input.focus(); input.select(); }
  }
  // U takes back the last change on the page, whether to one pair or to a whole set (an
  // ancestor segment deleted or marked), as far back as the state the page loaded
  const UNDO = [];
  // (`set` is given when only its empty columns change). The empty columns added with + are kept too
  function snapshot(list, set) {
    const pairList = Array.isArray(list) ? list : [list];
    const entry = pairList.map((p) =>
      [p, JSON.stringify({ cells: p.cells, morph: p.morph, status: p.status, note: p.note })]);
    entry.want = [...new Set(pairList.map((p) => p.set).concat(set || []))].map((s) => [s, { ...s.want }]);
    UNDO.push(entry);
    if (UNDO.length > 200) UNDO.shift();
  }
  function undoLast() {
    const entry = UNDO.pop();
    if (!entry) { say("Nothing left to take back.", true); return; }
    const sets = new Set();
    entry.forEach(([p, state]) => {
      Object.assign(p, JSON.parse(state));
      setRanks(p);
      save(p);
      sets.add(p.set);
    });
    entry.want.forEach(([set, want]) => { set.want = want; sets.add(set); });
    sets.forEach(redrawSet);
  }
  function redrawSet(set) {
    const hit = hits.find((h) => h.set === set);
    const section = [...$("ia-sets").querySelectorAll("section.set")].find((s) => s.dataset.set === set.id);
    if (hit && section) section.outerHTML = box(hit);
  }
  // after the set's ancestor changed shape: the empty columns added with + are kept by place,
  // and the places have moved, so they go
  function reshaped(set) {
    delete set.want;
    redrawSet(set);
  }
  // the morphology label of a pair after its marks changed
  function relabel(pair) {
    const was = parsePair(pair.base[0], pair.base[1]);
    const unchanged = was.length === pair.cells.length && pair.cells.every((c, k) => sameMorph(was[k], c) && was[k].top === c.top);
    pair.morph = unchanged ? pair.base[2] : pair.cells.some((c) => c.morph) ? `${pair.base[2] ? pair.base[2] + "; " : ""}edited by hand` : "";
  }
  function toggleMorph(pair, i) {
    markCell(pair.cells, i, morpheme);
    relabel(pair);
  }
  // the rows of a set whose ancestor has segment `seg` at rank k
  function ancestorRows(set, k, seg) {
    return set.rows.filter((p) => p.ranks.length > k && p.cells[p.ranks[k]].top === seg);
  }
  // morphology mode, a click on an ancestor letter: marked with the number picked in every row
  // of the set, or, if every row has it so already, unmarked in every row
  function markAncestorInSet(set, k, seg) {
    const rows = ancestorRows(set, k, seg);
    if (!rows.length) return;
    const on = !rows.every((p) => p.cells[p.ranks[k]].morph === morpheme);
    snapshot(rows);
    rows.forEach((p) => { markAncestor(p.cells, k, on ? morpheme : false); relabel(p); save(p); });
    say(`${seg} ${on ? `marked as morpheme ${morpheme}` : "unmarked as morphology"} in ${rows.length} ${rows.length === 1 ? "row" : "rows"}`);
    redrawSet(set);
  }
  // gap mode, the + beside an ancestor letter: a segment added to the set's ancestor, in every
  // row whose ancestor is the one the table shows
  function insertAncestorInSet(set, pos, seg, tops) {
    const rows = set.rows.filter((p) => p.ranks.length === tops.length &&
                                        p.ranks.every((i, k) => p.cells[i].top === tops[k]));
    if (!rows.length) return;
    const test = rows[0].cells.map((c) => ({ ...c }));
    const msg = insertAncestor(test, pos, seg);
    if (msg) { say(msg, true); return; }
    snapshot(rows);
    rows.forEach((p) => { insertAncestor(p.cells, pos, seg); setRanks(p); relabel(p); save(p); });
    const where = pos < tops.length ? `before ${tops[pos]}` : `after ${tops[tops.length - 1]}`;
    say(`${clean(seg)} added to the ancestor ${where} in ${rows.length} ${rows.length === 1 ? "row" : "rows"}, ` +
        "with a gap under it; type the reflexes in, or click an added segment to move it in. U takes it back");
    reshaped(set);
  }
  // the rows of a set whose ancestor is the one the table shows
  function rowsWithAncestor(set, tops) {
    return set.rows.filter((p) => p.ranks.length === tops.length &&
                                  p.ranks.every((i, k) => p.cells[i].top === tops[k]));
  }
  // gap mode, the + of a gap column: an ancestor segment put into that column in every row
  function ancestorIntoColumnInSet(set, slot, n, seg, tops) {
    const rows = rowsWithAncestor(set, tops);
    if (!rows.length) return;
    const msg = ancestorIntoColumn(rows[0].cells.map((c) => ({ ...c })), slot, n, seg);
    if (msg) { say(msg, true); return; }
    snapshot(rows);
    rows.forEach((p) => { ancestorIntoColumn(p.cells, slot, n, seg); setRanks(p); relabel(p); save(p); });
    say(`${clean(seg)} put in the ancestor in ${rows.length} ${rows.length === 1 ? "row" : "rows"}; ` +
        "segments in that column stand under it, the other rows have a gap. U takes it back");
    reshaped(set);
  }
  // how many added columns the rows have before ancestor segment k, and whether any row has
  // a reflex segment under it: what deleteAncestor and the like need so that every segment
  // keeps its column when the ancestor changes shape
  const placeWidth = (rows, k) => Math.max(0, ...rows.map((p) => (layoutOf(p.cells).added[k] || []).length));
  const anyUnder = (rows, k) => rows.some((p) => p.cells[p.ranks[k]] && p.cells[p.ranks[k]].bottom !== GAP);
  // column n of the added columns before ancestor segment `slot` taken out of the table: × in
  // typing mode, on an empty column, and ⌫ in gap mode, on any. It may be there only because +
  // put it there (set.want), with no cell in any row. The other columns stay as they are
  function removeColumnInSet(set, slot, n) {
    const hit = hits.find((h) => h.set === set);
    if (!hit) return;
    const cellOf = (p) => { const i = (layoutOf(p.cells).added[slot] || [])[n]; return i === undefined ? null : p.cells[i]; };
    const holds = (p) => { const c = cellOf(p); return !!c && !isFiller(c); };
    let touched = set.rows.filter(cellOf);
    if (!hit.rows.some(holds) && touched.some(holds)) {
      // it looks empty, but a row that is not on the page has a segment in it: that stays
      if (hit.rows.some(cellOf)) {
        say("A row that is not shown (uncertain, or filtered out) has a segment in this column, so the column stays", true);
        return;
      }
      touched = [];
    }
    const lost = touched.filter(holds).length, width = hit.rows[0].slots[slot];
    snapshot(touched, set);
    touched.forEach((p) => { deleteColumn(p.cells, "added", slot, n, 0); setRanks(p); relabel(p); save(p); });
    set.want = { ...set.want, [slot]: Math.min((set.want && set.want[slot]) || 0, width - 1) };
    say(lost ? `Column deleted in ${lost} ${lost === 1 ? "row" : "rows"}; the segments in it are gone, ` +
               "so those rows no longer spell their cited form. U takes it back"
             : "Empty column taken out. U takes it back");
    redrawSet(set);
  }
  // gap mode, ⌫: a whole column deleted in every row, reflex segments included
  function deleteColumnInSet(set, kind, slot, n, tops) {
    if (kind !== "rank") { removeColumnInSet(set, slot, n); return; }
    const touched = rowsWithAncestor(set, tops);
    if (!touched.length) return;
    if (tops.length < 2) { say("The ancestor would have no segment left.", true); return; }
    const width = placeWidth(touched, slot);
    snapshot(touched);
    touched.forEach((p) => { deleteColumn(p.cells, kind, slot, n, width); setRanks(p); relabel(p); save(p); });
    say(`Column deleted in ${touched.length} ${touched.length === 1 ? "row" : "rows"}; the segments in it are gone, ` +
        "so those rows no longer spell their cited form. U takes it back");
    reshaped(set);
  }
  // morphology mode, the button on a column line: the compound seam there taken away or put
  // in, in every row whose ancestor has that segment there
  function seamInSet(set, k, seg, on) {
    const rows = ancestorRows(set, k, seg);
    if (!rows.length) return;
    const msg = setSeam(rows[0].cells.map((c) => ({ ...c })), k, on);
    if (msg) { say(msg, true); return; }
    snapshot(rows);
    rows.forEach((p) => {
      setSeam(p.cells, k, on);
      // the row is labelled a compound while it has a seam, as it was first
      const items = String(p.morph || "").split("; ").filter((x) => x && x !== "compound");
      if (p.cells.some((c) => c.seam) && String(p.base[2] || "").split("; ").includes("compound")) items.unshift("compound");
      p.morph = items.join("; ");
      save(p);
    });
    say(`Compound boundary before ${seg} ${on ? "put in" : "taken away"} in ${rows.length} ${rows.length === 1 ? "row" : "rows"}; U takes it back`);
    redrawSet(set);
  }
  // typing mode, an ancestor letter changed: changed in every row whose ancestor has it there
  function renameAncestorInSet(set, k, seg, value) {
    const rows = ancestorRows(set, k, seg);
    if (!rows.length) return;
    const token = clean(value);
    if (token === seg) return;
    if (token === GAP) { deleteAncestorInSet(set, k, seg); return; }
    const msg = renameAncestor(rows[0].cells.map((c) => ({ ...c })), k, value);
    if (msg) { say(msg, true); redrawSet(set); return; }
    snapshot(rows);
    rows.forEach((p) => { renameAncestor(p.cells, k, value); relabel(p); save(p); });
    say(`${seg} changed to ${token} in the ancestor in ${rows.length} ${rows.length === 1 ? "row" : "rows"}; U takes it back`);
    reshaped(set);
  }
  // an ancestor letter dragged onto a gap column: moved there in every row with the ancestor
  // the table shows
  function moveAncestorInSet(set, k, slot, n, tops, seg) {
    const rows = rowsWithAncestor(set, tops);
    if (!rows.length) return;
    const width = placeWidth(rows, k), keep = anyUnder(rows, k);
    const msg = moveAncestor(rows[0].cells.map((c) => ({ ...c })), k, slot, n, width, keep);
    if (msg) { say(msg, true); return; }
    snapshot(rows);
    rows.forEach((p) => { moveAncestor(p.cells, k, slot, n, width, keep); setRanks(p); relabel(p); save(p); });
    say(`${seg} moved in the ancestor in ${rows.length} ${rows.length === 1 ? "row" : "rows"}: segments in that column stand ` +
        `under it, and what stood under it stays in a column of its own. U takes it back`);
    reshaped(set);
  }
  // gap mode, the × under an ancestor letter: the segment taken out of the set's ancestor
  function deleteAncestorInSet(set, k, seg) {
    const rows = ancestorRows(set, k, seg);
    if (!rows.length) return;
    if (rows.some((p) => p.ranks.length < 2)) { say("The ancestor would have no segment left.", true); return; }
    const width = placeWidth(rows, k), keep = anyUnder(rows, k);
    snapshot(rows);
    rows.forEach((p) => { deleteAncestor(p.cells, k, width, keep); setRanks(p); relabel(p); save(p); });
    say(`${seg} taken out of the ancestor in ${rows.length} ${rows.length === 1 ? "row" : "rows"}; press U to take it back`);
    reshaped(set);
  }
  function save(pair) {
    const [anc, ref] = renderPair(pair.cells);
    const same = anc === pair.base[0] && ref === pair.base[1] && pair.status === pair.base[3] && pair.note === pair.base[4];
    const item = { sheet: current.slug, key: pair.key, row: pair.n + 2, anc, ref, morph: pair.morph, status: pair.status, note: pair.note };
    if (same) { item.clear = true; item.morph = pair.base[2]; pair.morph = pair.base[2]; }
    pair.edited = same ? "" : `${identity.editor} ${new Date().toISOString().slice(0, 16)}`.trim();
    pair.again = false;
    delete changes[`${current.slug}\t${pair.key}`];
    if (!same) changes[`${current.slug}\t${pair.key}`] = { ...item, editor: identity.editor, saved: new Date().toISOString() };
    queue = queue.filter((q) => !(q.sheet === item.sheet && q.key === item.key));
    queue.push(item);
    remember();
    flush();
    refreshTotals();
  }

  // ------------------------------------------------------------- drawing
  // gap mode: a segment with an arrow on each side; each click moves it one column, and a
  // click on the segment itself picks it for the arrow keys
  let picked = null;
  function stepper(pair, i) {
    const seg = esc(pair.cells[i].bottom);
    return `<button class="gp" type="button" data-i="${i}" data-side="left" aria-label="Move ${seg} one column left" title="One column left">←</button>` +
           `<button class="gsel" type="button" data-i="${i}" title="Pick ${seg}: the arrow keys move it">${seg}</button>` +
           `<button class="gp" type="button" data-i="${i}" data-side="right" aria-label="Move ${seg} one column right" title="One column right">→</button>`;
  }
  // the number of a marked segment's morpheme, after it. While editing it is a box to type in
  // (`at` says which segment it belongs to); in morphology mode a mark with no number has an
  // empty box
  const morphNumber = (morph, at, seg) => {
    const n = numberOf(morph);
    if (editing && !gapping && morph && (n || brush)) {
      return `<input class="ia-num" ${at} value="${n}" inputmode="numeric" maxlength="3" autocomplete="off" aria-label="Morpheme number of ${seg}" title="Morpheme number: type another, or empty it">`;
    }
    return n ? `<sub class="ia-mn">${n}</sub>` : "";
  };
  const isPicked = (pair, i) => editing && gapping && picked && picked.key === pair.key && picked.i === i;
  // the cell a merged one (= or =>) went into: the nearest cell on that side that holds a segment
  function mergeHost(cells, i) {
    const step = cells[i].bottom === "=>" ? 1 : -1;
    for (let j = i + step; j >= 0 && j < cells.length; j += step) {
      const b = cells[j].bottom;
      if (b !== GAP && !isMerged(b) && !landOf(b)) return j;
    }
    return -1;
  }
  // the cell a split one (=x or =>x) belongs with: the ancestor's cell right beside it
  function splitHost(cells, i) {
    const s = splitOf(cells[i].bottom), step = s.right ? 1 : -1;
    let j = i + step;
    while (j >= 0 && j < cells.length && splitOf(cells[j].bottom) && splitOf(cells[j].bottom).right === s.right) j += step;
    if (j < 0 || j >= cells.length) return -1;
    const b = cells[j].bottom;
    return cells[j].top !== ADDED && b !== GAP && !isMerged(b) && !landOf(b) ? j : -1;
  }
  const hostsMerge = (cells, i) => cells.some((c, j) => (isMerged(c.bottom) && mergeHost(cells, j) === i) ||
                                                        (splitOf(c.bottom) && splitHost(cells, j) === i));
  // how a cell with a mark reads on the page: what it shows, its classes and its hover text
  function markView(cells, i) {
    const b = cells[i].bottom, moved = movedOf(b), land = landOf(b), split = splitOf(b);
    if (split) {
      const host = splitHost(cells, i);
      return { text: split.right ? `${split.seg}›` : `‹${split.seg}`, cls: "sp",
               tip: host < 0 ? "split, but there is no neighboring segment that continues an ancestor segment"
                             : `split from the neighboring segment ${cells[host].bottom}: both continue ${cells[host].top}` };
    }
    if (isMerged(b)) {
      const host = mergeHost(cells, i);
      return { text: b === "=>" ? "›" : "‹", cls: "mg", tip: host < 0 ? "merged, but there is no neighboring segment" : `merged with the neighboring segment ${cells[host].bottom} (coalescence)` };
    }
    if (moved) {
      return { text: moved.seg, cls: `mv${moved.seg !== cells[i].top ? " c" : ""}`, tip: `site of metathesis: ${moved.seg} continues ${cells[i].top} and stands where the row has ↷` };
    }
    if (land) {
      const from = cells.find((c) => { const m = movedOf(c.bottom); return m && m.n === land.n; });
      return { text: from ? `↷${movedOf(from.bottom).seg}` : "↷", cls: "ld", tip: from ? `site of metathesized segment: ${movedOf(from.bottom).seg}, from ${from.top}` : "site of a metathesized segment, but the row marks no site of metathesis" };
    }
    return null;
  }
  function segCell(pair, i) {
    const cell = pair.cells[i];
    const lost = cell.bottom === GAP;
    const was = pair.baseRanks[pair.ranks.indexOf(i)];
    const fixed = !was || was.bottom !== cell.bottom || !sameMorph(was, cell);
    const mark = markView(pair.cells, i);
    const cls = ["seg", mark ? mark.cls : lost ? "lost" : cell.bottom !== cell.top ? "c" : "", hostsMerge(pair.cells, i) ? "mgh" : "",
                 cell.morph ? "m" : "", cell.seam ? "seam" : "", fixed ? "fix" : "",
                 isPicked(pair, i) ? "picked" : ""].join(" ");
    const tips = [mark ? mark.tip : "", fixed && was ? `first alignment: ${was.bottom}${was.morph ? ` (${["morphology", numberOf(reflexMorph(was))].filter(Boolean).join(" ")})` : ""}` : ""].filter(Boolean);
    const tip = tips.length ? ` title="${esc(tips.join("; "))}"` : "";
    let body = esc(mark ? mark.text : lost ? GAP : cell.bottom);
    if (editing && !brush) body = `<input class="cell" data-i="${i}" value="${esc(lost ? "" : cell.bottom)}" aria-label="Reflex of ${esc(cell.top)}">`;
    if (editing && brush) body = `<button class="mk" type="button" data-i="${i}" aria-pressed="${!!cell.morph}">${esc(lost ? GAP : cell.bottom)}</button>`;
    if (editing && gapping && !lost) {
      body = stepper(pair, i);
    } else if (editing && gapping) {
      body = esc(GAP);
    }
    return `<td class="${cls}" data-i="${i}"${tip}>${body}${morphNumber(reflexMorph(cell), `data-i="${i}"`, esc(lost ? cell.top : cell.bottom))}</td>`;
  }
  // cells of a pair by slot: added[p] are the segments the reflex has where the ancestor has
  // a gap, before ancestor segment p (the last entry is the end of the word), and rank[p] is
  // that segment's cell. Each gap in the ancestor is a green column of its own.
  function layout(pair) {
    return layoutOf(pair.cells);
  }
  function addedCell(pair, i, green, p, n) {
    const kind = green ? "add" : "add plain";
    // a placeholder (· over -) is an empty cell of the row
    if (i !== undefined && isFiller(pair.cells[i])) i = undefined;
    // where the cell is, for a segment dragged onto it
    const at = `data-slot="${p}" data-n="${n}"${i === undefined ? "" : ` data-i="${i}"`}`;
    if (i === undefined) {
      // typing mode: a segment can be typed into this row's gap in the column
      if (editing && !brush && !gapping) {
        return `<td class="seg ${kind} none" ${at}><input class="cell slotin" data-slot="${p}" data-n="${n}" data-green="${green ? 1 : 0}" value="" aria-label="Add a segment to this row here"></td>`;
      }
      return `<td class="seg ${kind} none" ${at}>${GAP}</td>`;
    }
    const seg = esc(pair.cells[i].bottom), number = morphNumber(pair.cells[i].morph, `data-i="${i}"`, seg);
    if (editing && gapping) return `<td class="seg ${kind}${isPicked(pair, i) ? " picked" : ""}" ${at}>${stepper(pair, i)}${number}</td>`;
    if (editing && brush) return `<td class="seg ${kind}" ${at}><button class="mk" type="button" data-i="${i}" aria-pressed="${!!pair.cells[i].morph}">${seg}</button>${number}</td>`;
    // a suffix or an unplaced segment can be changed too; emptied, it is taken out
    if (editing) return `<td class="seg ${kind}" ${at}><input class="cell" data-i="${i}" value="${seg}" aria-label="Segment the ancestor lacks">${number}</td>`;
    const mark = markView(pair.cells, i);
    if (mark) return `<td class="seg ${kind} ${mark.cls}" ${at} title="${esc(mark.tip)}">${esc(mark.text)}${number}</td>`;
    return `<td class="seg ${kind}${hostsMerge(pair.cells, i) ? " mgh" : ""}" ${at}>${seg}${number}</td>`;
  }
  // `slots[p]` is how many columns the added segments before p need in this table
  function rowHTML(pair, slots, greens) {
    const excluded = /excluded/.test(pair.status);
    let h = `<tr class="${excluded ? "ex" : ""}" data-key="${esc(pair.key)}">`;
    h += `<td class="lang">${esc(pair.language)}</td><td class="form">${esc(pair.form)}</td>`;
    const { added, rank } = layout(pair);
    slots.forEach((width, p) => {
      for (let k = 0; k < width; k++) h += addedCell(pair, added[p] ? added[p][k] : undefined, greens[p][k], p, k);
      if (p < rank.length) h += segCell(pair, rank[p]);
      else if (p < slots.length - 1) h += "<td></td>";
    });
    // a consonant merger in a language whose script writes no double consonants: the single
    // consonant may stand for a geminate, which would be no merger
    const single = NO_GEMINATES.test(pair.base_language) && pair.cells.some((c) => isMerged(c.bottom) && isConsonant(c.top));
    const status = (pair.status && pair.status !== "machine" ? `<span class="tag ${esc(pair.status.split(" ")[0])}">${esc(pair.status)}</span>` : "") +
                   (single ? '<span class="tag nogem" title="This script does not write double consonants, so the single consonant may stand for a geminate">script writes no geminates</span>' : "") +
                   (pair.again ? '<span class="tag again">look again</span>' : "");
    h += `<td class="where">${esc(pair.rule())}${status}${pair.details ? ` <span class="det">${esc(pair.details)}</span>` : ""}${pair.edited ? ` <span class="det">edited ${esc(pair.edited)}</span>` : ""}${attHTML(pair.att, "det")}</td>`;
    if (editing) {
      h += `<td class="tools">${pair.again ? '<button class="lookedagain" type="button" title="Save this row as it stands, under your name">looked at again</button> ' : ""}` +
           `<label><input class="exclude" type="checkbox"${excluded ? " checked" : ""}> exclude</label> ` +
           `<label><input class="uncertain" type="checkbox"${pair.status === "uncertain" ? " checked" : ""}> uncertain</label>` +
           `<input class="note" type="text" placeholder="note" aria-label="Note" value="${esc(pair.note)}"></td>`;
    } else if (pair.note) {
      h += `<td class="where">${esc(pair.note)}</td>`;
    }
    return h + "</tr>";
  }
  // the mark of ancestor segment k at the top of a table: there if every row has it marked, and
  // with its number if every row has the same one
  function headMorph(rows, k) {
    const marks = rows.map((p) => (p.cells[p.ranks[k]] ? p.cells[p.ranks[k]].morph : false));
    return marks.every(Boolean) && (marks.every((m) => m === marks[0]) ? marks[0] : true);
  }
  function box(hit) {
    const { set, rows } = hit;
    const first = rows[0];
    const segs = first.ranks.map((i) => first.cells[i]);
    const everyone = segs.map((_, k) => headMorph(rows, k));
    // columns the editor added with + and has not filled yet (set.want: place -> width)
    const slots = segs.map((_, k) => (set.want && set.want[k]) || 0).concat([(set.want && set.want[segs.length]) || 0]);
    rows.forEach((p) => {
      layout(p).added.forEach((list, k) => { if (k < slots.length) slots[k] = Math.max(slots[k], list.length); });
      p.slots = slots;
    });
    // a column is green if it holds a suffix in any row, and grey if it holds only segments
    // the aligner could not place
    const greens = slots.map((width) => Array(width).fill(false));
    rows.forEach((p) => {
      p.greens = greens;
      layout(p).added.forEach((list, k) => list.forEach((i, n) => {
        if (k < greens.length && p.cells[i].morph) greens[k][n] = true;
      }));
    });
    let h = `<section class="set" data-set="${esc(set.id)}"><h3>${esc(set.head || segs.map((s) => s.top).join(""))}`;
    if (set.gloss && set.gloss !== set.head) h += ` <span class="gl">‘${esc(set.gloss)}’</span>`;
    const aside = set.rows.filter((p) => p.status === "uncertain").length;
    h += ` <span class="id">${esc(set.id)}, ${rows.length} of ${set.rows.length} ${set.rows.length === 1 ? "form" : "forms"}${aside ? `, ${aside} uncertain` : ""}</span>`;
    h += attHTML(set.att, "id");
    if (editing) {
      const mine = set.checks.includes(identity.editor.replace(/\|/g, " "));
      h += ` <label class="chk"><input class="setcheck" type="checkbox" data-id="${esc(set.id)}"${mine ? " checked" : ""}> I checked this set</label>`;
      h += ` <label class="chk2"><input class="setproblem" type="checkbox" data-id="${esc(set.id)}"${set.problem ? " checked" : ""}> mark as problematic</label>`;
      // rows automatically repaired: one tick says they have been looked at again
      if (set.rows.some((p) => p.again)) h += ` <label class="chk2"><input class="setagain" type="checkbox" data-id="${esc(set.id)}"> looked at again</label>`;
    }
    if (set.learned) h += '<span class="tag learned">probable learned form</span>';
    h += `<span class="oks">${checkLabel(set)}</span>`;
    if (set.problem) h += `<span class="tag excluded">marked as problematic${set.problem.editor ? ` by ${esc(set.problem.editor)}` : ""}</span>`;
    h += "</h3>";
    h += '<table><thead><tr class="anc"><th class="lang" scope="col">Language</th><th class="form" scope="col">As cited</th>';
    // gap mode: ⌫ deletes a whole column in every row of the set
    const drop = (attrs, what) => `<button class="cdel" type="button" ${attrs} aria-label="Delete ${what} in every row of this set" title="Delete ${what} in every row of this set">⌫</button>`;
    const typing = editing && !brush && !gapping;
    // typing mode: + inserts an empty column, to drag a segment into
    const column = (slot, where) => `<button class="cadd${slot === segs.length ? " after" : ""}" type="button" data-slot="${slot}" aria-label="Insert an empty column ${where}" title="Insert an empty column ${where}">+</button>`;
    slots.forEach((width, k) => {
      for (let n = 0; n < width; n++) {
        // gap mode: + puts an ancestor segment into this gap column; typing mode: the
        // segment is typed in at the top of the column, and × takes the column out if no row
        // has a segment in it
        const empty = rows.every((p) => { const i = (layout(p).added[k] || [])[n]; return i === undefined || isFiller(p.cells[i]); });
        const body = editing && gapping
          ? `<button class="aput" type="button" data-slot="${k}" data-n="${n}" aria-label="Put an ancestor segment in this column" title="Put an ancestor segment in this column">+</button>` +
            drop(`data-kind="added" data-slot="${k}" data-n="${n}"`, "this column and its segments")
          : typing
            ? `<input class="aslot" data-slot="${k}" data-n="${n}" value="" placeholder="${GAP}" aria-label="Put an ancestor segment over this column, in every row of this set" title="Type an ancestor segment to put over this column">` +
              (empty ? `<button class="crem" type="button" data-slot="${k}" data-n="${n}" aria-label="Take this empty column out" title="Take this empty column out">×</button>` : "")
            : GAP;
        h += `<th class="add${greens[k][n] ? "" : " plain"}" scope="col" data-slot="${k}" data-n="${n}">${body}</th>`;
      }
      if (k < segs.length) {
        const cls = [everyone[k] ? "m" : "", segs[k].seam ? "seam" : ""].join(" ").trim();
        const seg = esc(segs[k].top);
        let body = seg;
        if (typing) {
          // the letter can be changed in every row of the set; emptied, it is taken out of
          // the ancestor (what stood under it stays)
          body = column(k, `before ${seg}`) +
                 `<input class="acell" data-k="${k}" data-seg="${seg}" value="${seg}" aria-label="Ancestor segment ${seg}, changed in every row of this set" title="Change ${seg} in every row of this set; empty it to take it out">` +
                 (k === segs.length - 1 ? column(k + 1, `after ${seg}`) : "");
        }
        // morphology mode: the letter marks or unmarks the segment in every row of the set;
        // gap mode: × takes the segment out of the set's ancestor
        if (editing && brush) {
          // on the line before the letter: × takes the compound seam there away, | puts one there
          const seam = k === 0 ? "" : segs[k].seam
            ? `<button class="aseam on" type="button" data-k="${k}" data-seg="${seg}" data-on="0" aria-label="Take away the compound boundary before ${seg} in every row of this set" title="Take away the compound boundary before ${seg}">×</button>`
            : `<button class="aseam" type="button" data-k="${k}" data-seg="${seg}" data-on="1" aria-label="Put a compound boundary before ${seg} in every row of this set" title="Put a compound boundary before ${seg}">|</button>`;
          body = seam + `<button class="amk" type="button" data-k="${k}" data-seg="${seg}" aria-pressed="${!!everyone[k]}" title="Mark or unmark ${seg} as morpheme ${morpheme} in every row of this set">${seg}</button>`;
        } else if (editing && gapping) {
          // + adds a segment to the ancestor before this one (and, on the last, after it too)
          const add = (pos, where) => `<button class="aadd" type="button" data-pos="${pos}" aria-label="Add a segment to the ancestor ${where}" title="Add a segment to the ancestor ${where}">+</button>`;
          body = add(k, `before ${seg}`) + seg +
                 (segs.length > 1 ? `<button class="adel" type="button" data-k="${k}" data-seg="${seg}" aria-label="Take ${seg} out of the ancestor in every row of this set" title="Take ${seg} out of the ancestor; what stands under it stays">×</button>` +
                                    drop(`data-kind="rank" data-slot="${k}" data-n="0"`, `the column of ${seg}, with what stands under it,`) : "") +
                 (k === segs.length - 1 ? add(k + 1, `after ${seg}`) : "");
        }
        h += `<th scope="col"${cls ? ` class="${cls}"` : ""} data-k="${k}" data-seg="${seg}">${body}${morphNumber(everyone[k], `data-k="${k}" data-seg="${seg}"`, `${seg} in the ancestor`)}</th>`;
      }
    });
    h += '<th class="where" scope="col">Morphology, status, source</th>' + (editing ? '<th class="where" scope="col">Edit</th>' : "") + "</tr></thead><tbody>";
    rows.forEach((p) => { h += rowHTML(p, slots, greens); });
    return h + "</tbody></table></section>";
  }
  function draw() {
    // the largest sets run to 200 forms, so a page is counted in forms as well as sets
    let html = "", forms = 0, i = shown;
    for (; i < hits.length && i < shown + PAGE && forms < ROWS; i++) {
      html += box(hits[i]);
      forms += hits[i].rows.length;
    }
    $("ia-sets").insertAdjacentHTML("beforeend", html);
    shown = i;
    $("ia-more").hidden = shown >= hits.length;
  }
  function apply() {
    if (!current) return;
    const q = fold($("ia-q").value.trim()), lang = $("ia-lang").value, status = $("ia-status").value, morph = $("ia-morph").value;
    hits = [];
    let forms = 0;
    SETS.forEach((set) => {
      // a problem set leaves every view but its own and the rows to look at again
      if (status === "problem" ? !set.problem : set.problem && status !== "again") return;
      if (checkedAway(set, status)) return;
      // a checked set on the page only for its rows to look at again goes if the filters hide them
      const forAgain = set.checks.length && status !== "checked" && !KEEPS_CHECKED.includes(status);
      if (status === "learned" && !set.learned) return;
      const whole = q && set.f.includes(q);
      const rows = set.rows.filter((p) => {
        if (lang && p.base_language !== lang) return false;
        // an uncertain row leaves its table and is seen only in the views that ask for it
        if (p.status === "uncertain" && status !== "uncertain" && status !== "edited" && status !== "again") return false;
        if (status === "edited" && !p.edited) return false;
        if (status === "again" && !p.again) return false;
        if (status === "marks" && !p.cells.some((c) => isMark(c.bottom))) return false;
        if (status && !["edited", "checked", "problem", "learned", "again", "marks"].includes(status) && !p.status.startsWith(status)) return false;
        const marked = p.cells.some((c) => c.morph);
        if (morph === "yes" && !marked) return false;
        if (morph === "no" && marked) return false;
        if (morph && !["yes", "no"].includes(morph) && !p.morph.includes(morph)) return false;
        return !q || whole || p.f.includes(q);
      });
      if (forAgain && !rows.some((p) => p.again)) return;
      if (rows.length) { hits.push({ set, rows }); forms += rows.length; }
    });
    const how = $("ia-sort").value;
    // sets with a row to look at again come first, in either order
    const later = (h) => (h.rows.some((p) => p.again) ? 0 : 1);
    hits.sort((x, y) => (later(x) - later(y)) ||
      (how === "a" ? (x.set.f < y.set.f ? -1 : x.set.f > y.set.f ? 1 : 0) : (y.rows.length - x.rows.length)));
    $("ia-count").textContent = `${num(forms)} forms in ${num(hits.length)} sets`;
    $("ia-sets").innerHTML = hits.length ? "" : '<div class="empty">No forms match these filters.</div>';
    shown = 0;
    draw();
  }

  // ------------------------------------------------------------- loading
  async function open(slug) {
    const entry = INDEX.find((s) => s.slug === slug) || INDEX[0];
    current = entry;
    $("ia-sheet").value = entry.slug;
    try { history.replaceState(null, "", `#${entry.slug}`); } catch (e) { /* no matter */ }
    $("ia-sets").innerHTML = `<div class="empty">Loading ${num(entry.rows)} rows…</div>`;
    $("ia-more").hidden = true;
    const r = await fetch(`${BASE}${entry.slug}.json`);
    if (!r.ok) throw new Error(`${r.status} ${r.statusText}`);
    const data = await r.json();
    // where and when a form is attested (causal/indic_attestation.py): [where, when, basis n]
    ATT = { where: data.where || {}, cited: data.cited || {}, heads: data.heads || {}, notes: data.att_notes || [] };
    const byId = new Map();
    pairs.clear();
    // an edit made on another sheet can't be taken back from here: it would be saved to this one
    UNDO.length = 0;
    const languages = {}, rules = {};
    data.rows.forEach((row, n) => {
      const key = row[0], cut = key.lastIndexOf("|");
      const id = key.slice(0, cut);
      let set = byId.get(id);
      if (!set) { set = { id, head: row[3], gloss: row[1], rows: [], att: ATT.heads[id] || null }; byId.set(id, set); }
      const language = row[2].split("#")[0];
      if (row[9].includes(LEARNED)) set.learned = true;
      const details = row[9].replace(new RegExp(`(^|; )${LEARNED}(?=;|$)`), "");
      const pair = { key, n, set, language: row[2], base_language: language, form: row[4], base: [row[5], row[6], row[7], row[8], row[10]],
                     details, f: fold(`${row[2]} ${row[4]}`), att: ATT.cited[key] || ATT.where[row[2]] || null };
      pair.rule = function () { return this.morph; };
      overlay(pair);
      languages[language] = (languages[language] || 0) + 1;
      row[7].split("; ").forEach((x) => { if (x) rules[x] = (rules[x] || 0) + 1; });
      set.rows.push(pair);
      pairs.set(key, pair);
    });
    SETS = [...byId.values()];
    SETS.forEach((s) => { s.f = fold(`${s.head} ${s.gloss} ${s.id}`); setChecks(s); });
    showChecked();
    $("ia-lang").innerHTML = '<option value="">all languages</option>' + Object.keys(languages).sort()
      .map((k) => `<option value="${esc(k)}">${esc(k)} (${num(languages[k])})</option>`).join("");
    $("ia-morph").innerHTML = '<option value="">all forms</option><option value="yes">with morphology marked</option><option value="no">without</option>' +
      Object.keys(rules).sort((a, b) => rules[b] - rules[a]).slice(0, 30).map((k) => `<option value="${esc(k)}">${esc(k)} (${num(rules[k])})</option>`).join("");
    showLink();
    $("ia-about").textContent = `${num(entry.rows)} pairs in ${num(entry.sets)} sets, ${num(entry.languages)} language labels; ` +
      `${num(entry.marked)} pairs have morphology marked, ${num(entry.reviewed)} were reviewed.`;
    apply();
  }
  function showLink() {
    const link = current && links[current.slug];
    $("ia-open").hidden = !link;
    if (link) $("ia-open").href = link;
  }
  async function readChanges() {
    if (!ENDPOINT) return;
    try {
      const r = await fetch(ENDPOINT);
      const data = await r.json();
      changes = {};
      (data.changes || []).forEach((c) => { changes[`${c.sheet}\t${c.key}`] = c; });
    } catch (e) {
      say("Could not read the saved edits from Google Sheets. Reload to try again.", true);
    }
    // edits that have not gone out yet are newer than anything the sheet holds
    queue.forEach((item) => {
      if (item.clear) delete changes[`${item.sheet}\t${item.key}`];
      else changes[`${item.sheet}\t${item.key}`] = { ...item, editor: identity.editor, saved: "not yet saved" };
    });
  }
  async function start() {
    recall();
    const r = await fetch(`${BASE}index.json`);
    if (!r.ok) throw new Error(`${r.status} ${r.statusText}`);
    INDEX = (await r.json()).sort((x, y) => x.sets - y.sets);
    $("ia-edit").disabled = !ENDPOINT;
    if (!ENDPOINT) $("ia-edit").title = "Saving to Google Sheets is not switched on yet";
    await readChanges();
    fillSheets();
    await open(decodeURIComponent(location.hash.slice(1)));
    if (queue.length) flush();
  }

  // ------------------------------------------------------------- events
  function setEditing(on) {
    editing = on;
    brush = false;
    gapping = false;
    $("ia-gap").setAttribute("aria-pressed", "false");
    $("ia-edit").setAttribute("aria-pressed", on ? "true" : "false");
    $("ia-editbar").hidden = !on;
    $("ia-brush").setAttribute("aria-pressed", "false");
    drawPalette();
    apply();
  }
  $("ia-sheet").addEventListener("change", (e) => {
    open(e.target.value).catch((err) => { $("ia-sets").innerHTML = `<div class="empty">The sheet could not be loaded (${esc(err.message)}).</div>`; });
  });
  $("ia-q").addEventListener("input", () => { clearTimeout(wait); wait = setTimeout(apply, 180); });
  ["ia-lang", "ia-status", "ia-morph", "ia-sort"].forEach((id) => $(id).addEventListener("change", apply));
  $("ia-more").addEventListener("click", draw);
  $("ia-edit").addEventListener("click", () => {
    if (editing) { setEditing(false); return; }
    $("ia-editor").value = identity.editor;
    $("ia-pass").value = identity.pass;
    $("ia-login").hidden = false;
    $("ia-editor").focus();
  });
  $("ia-login").addEventListener("submit", async (e) => {
    e.preventDefault();
    const editor = $("ia-editor").value.trim(), pass = $("ia-pass").value;
    $("ia-loginmsg").textContent = "Checking…";
    try {
      const res = await post({ action: "check", pass });
      if (!res.ok) { $("ia-loginmsg").textContent = "That passphrase was not accepted."; return; }
      identity = { editor, pass };
      links = res.links || {};
      showLink();
      remember();
      $("ia-loginmsg").textContent = "";
      $("ia-login").hidden = true;
      setEditing(true);
      flush();
    } catch (err) {
      $("ia-loginmsg").textContent = `Google Sheets did not answer (${err.message}).`;
    }
  });
  // morphology mode: the numbers to mark with, as many as the sheet's saved rows use and at
  // least nine; + offers one more
  function drawPalette() {
    const el = $("ia-morphemes");
    el.hidden = !brush;
    if (!brush) return;
    Object.keys(changes).forEach((k) => {
      if (!k.startsWith(`${current.slug}\t`)) return;
      for (const m of `${changes[k].anc} ${changes[k].ref}`.matchAll(/\]([0-9]+)/g)) offered = Math.max(offered, +m[1]);
    });
    el.innerHTML = "Morpheme " + Array.from({ length: offered }, (_, k) => k + 1).map((n) =>
      `<button class="ia-morpheme" type="button" data-n="${n}" aria-pressed="${n === morpheme}"${n < 10 ? ` title="Key ${n}"` : ""}>${n}</button>`).join("") +
      '<button class="ia-morpheme" type="button" data-n="more" aria-label="One more morpheme number" title="One more number">+</button>';
  }
  function pickMorpheme(n) {
    offered = Math.max(offered, n);
    morpheme = n;
    setTool(true, false);
  }
  function setTool(useBrush, useGap) {
    brush = useBrush;
    gapping = useGap;
    if (!useGap) picked = null;
    drawPalette();
    $("ia-brush").setAttribute("aria-pressed", brush ? "true" : "false");
    $("ia-gap").setAttribute("aria-pressed", gapping ? "true" : "false");
    // the sets on the page are drawn again where they are, so the reader keeps their place
    [...$("ia-sets").querySelectorAll("section.set")].forEach((section) => {
      const hit = hits.find((h) => h.set.id === section.dataset.set);
      if (hit) section.outerHTML = box(hit);
    });
    say(brush ? `Marking morpheme ${morpheme}: click a segment in a row, or an ancestor letter for the ancestor in the whole set; a second click takes it back. A number beside a segment can be typed over. Keys 1 to 9 pick the morpheme; × on a vertical line takes the compound boundary away (M or Esc to leave)`
        : gapping ? "Gap mode: ← → move a segment one column at a time (or click it, then the arrow keys); × takes an ancestor segment out (G or Esc to leave)"
        : "Typing mode: drag a segment to move it, + at the top adds an empty column, × takes an empty one out");
  }
  $("ia-brush").addEventListener("click", () => setTool(!brush, false));
  $("ia-gap").addEventListener("click", () => setTool(false, !gapping));
  $("ia-morphemes").addEventListener("click", (e) => {
    const b = e.target.closest("button.ia-morpheme");
    if (b) pickMorpheme(b.dataset.n === "more" ? offered + 1 : +b.dataset.n);
  });
  $("ia-sets").addEventListener("click", (e) => {
    const col = e.target.closest("button.cadd");
    if (col) {
      // an empty column in that place, one wider than the widest row there
      const section = col.closest("section.set");
      const hit = hits.find((h) => h.set.id === section.dataset.set);
      if (!hit) return;
      const slot = +col.dataset.slot, set = hit.set;
      snapshot([], set);
      set.want = { ...set.want };
      set.want[slot] = 1 + Math.max(set.want[slot] || 0,
                                    ...hit.rows.map((p) => (layoutOf(p.cells).added[slot] || []).length));
      redrawSet(set);
      say("Empty column added: drag a segment into it, or type an ancestor segment at its top; × takes it out again");
      return;
    }
    const gone = e.target.closest("button.crem");
    if (gone) {
      const hit = hits.find((h) => h.set.id === gone.closest("section.set").dataset.set);
      if (hit) removeColumnInSet(hit.set, +gone.dataset.slot, +gone.dataset.n);
      return;
    }
    const head = e.target.closest("button.amk, button.aseam, button.adel, button.aadd, button.aput, button.cdel");
    if (head) {
      const section = head.closest("section.set");
      const set = SETS.find((s) => s.id === section.dataset.set);
      const hit = hits.find((h) => h.set === set);
      if (!set || !hit) return;
      const first = hit.rows[0], tops = first.ranks.map((i) => first.cells[i].top);
      if (head.classList.contains("aseam")) seamInSet(set, +head.dataset.k, head.dataset.seg, head.dataset.on === "1");
      else if (head.classList.contains("amk")) markAncestorInSet(set, +head.dataset.k, head.dataset.seg);
      else if (head.classList.contains("adel")) deleteAncestorInSet(set, +head.dataset.k, head.dataset.seg);
      else if (head.classList.contains("cdel")) deleteColumnInSet(set, head.dataset.kind, +head.dataset.slot, +head.dataset.n, tops);
      else {
        // + becomes a small box for the new segment: Enter adds it, Esc leaves it
        const field = document.createElement("input");
        field.className = "anew";
        if (head.classList.contains("aput")) {
          field.dataset.slot = head.dataset.slot;
          field.dataset.n = head.dataset.n;
        } else {
          field.dataset.pos = head.dataset.pos;
        }
        field.setAttribute("aria-label", head.getAttribute("aria-label"));
        field.placeholder = "+";
        head.replaceWith(field);
        field.focus();
      }
      return;
    }
    const looked = e.target.closest("button.lookedagain");
    if (looked) {
      const pair = pairs.get(looked.closest("tr").dataset.key);
      if (pair) lookedAgain(pair.set, [pair], looked.closest("section.set"));
      return;
    }
    const button = e.target.closest("button.mk, button.gp, button.gsel");
    if (!button) return;
    const pair = pairs.get(button.closest("tr").dataset.key);
    const i = +button.dataset.i;
    if (button.classList.contains("gsel")) {
      picked = { key: pair.key, i };
      redraw(pair, button);
      focusPicked();
      say(`${pair.cells[i].bottom} picked: ← and → move it one column at a time`);
      return;
    }
    if (button.classList.contains("gp")) {
      step(pair, i, button.dataset.side === "left" ? -1 : 1, button);
      return;
    }
    snapshot(pair);
    toggleMorph(pair, i);
    save(pair);
    redraw(pair, button);
  });
  // gap mode: a segment moved one column (stepReflex); it stays picked for the arrow keys
  function step(pair, i, dir, inside) {
    snapshot(pair);
    const seg = pair.cells[i] ? pair.cells[i].bottom : "";
    const result = stepReflex(pair.cells, i, dir, pair.slots);
    if (result.msg) { UNDO.pop(); say(result.msg, true); return; }
    setRanks(pair);
    save(pair);
    picked = { key: pair.key, i: result.i };
    redraw(pair, inside);
    focusPicked();
    say(`${seg} moved one column ${dir < 0 ? "left" : "right"}; U takes it back`);
  }
  // the picked segment's button gets the focus, so the arrow keys go on moving it
  function focusPicked() {
    if (!picked) return;
    const tr = [...$("ia-sets").querySelectorAll("tr[data-key]")].find((t) => t.dataset.key === picked.key);
    const b = tr && tr.querySelector(`button.gsel[data-i="${picked.i}"]`);
    if (b) b.focus({ preventScroll: true });
  }
  // a number typed beside a segment: beside an ancestor letter at the top it is the ancestor's in
  // every row of the set, in a row it is that reflex segment's. The table is not drawn again,
  // only its numbers, so the box or button clicked next is still there
  function typeNumber(input) {
    const section = input.closest("section.set");
    const hit = hits.find((h) => h.set.id === section.dataset.set);
    if (!hit) return;
    const text = input.value.trim(), number = /^[0-9]*$/.test(text) ? +text : NaN;
    let rows = [];
    if (Number.isNaN(number)) say("Type a number, or empty the box to take the number away", true);
    else if (input.dataset.k !== undefined) {
      const k = +input.dataset.k, seg = input.dataset.seg;
      rows = ancestorRows(hit.set, k, seg);
      snapshot(rows);
      rows.forEach((p) => { markAncestor(p.cells, k, number || true); relabel(p); save(p); });
      say(`${seg} ${number ? `is morpheme ${number}` : "has no morpheme number"} in ${rows.length} ${rows.length === 1 ? "row" : "rows"}`);
    } else {
      const pair = pairs.get(input.closest("tr").dataset.key), i = +input.dataset.i, was = renderPair(pair.cells).join();
      snapshot(pair);
      numberCell(pair.cells, i, number);
      if (renderPair(pair.cells).join() === was) UNDO.pop();
      else { rows = [pair]; relabel(pair); save(pair); }
    }
    if (rows.length && number > offered) drawPalette();
    section.querySelectorAll("input.ia-num").forEach((el) => {
      // the default value is what Esc goes back to
      const show = (n) => { el.defaultValue = n; el.value = n; };
      if (el.dataset.k !== undefined) { show(numberOf(headMorph(hit.rows, +el.dataset.k))); return; }
      const pair = pairs.get(el.closest("tr").dataset.key), i = +el.dataset.i, cell = pair.cells[i];
      show(numberOf(reflexMorph(cell)));
      const was = pair.baseRanks[pair.ranks.indexOf(i)];
      if (cell.top !== ADDED) el.closest("td").classList.toggle("fix", !was || was.bottom !== cell.bottom || !sameMorph(was, cell));
    });
  }
  // the number in a box is selected when the box is entered, so that typing replaces it
  $("ia-sets").addEventListener("focusin", (e) => { if (e.target.classList.contains("ia-num")) e.target.select(); });
  $("ia-sets").addEventListener("change", (e) => {
    if (e.target.classList.contains("ia-num")) { typeNumber(e.target); return; }
    if (e.target.classList.contains("setcheck")) {
      const set = SETS.find((s) => s.id === e.target.dataset.id);
      toggleCheck(set, e.target.checked);
      e.target.closest("h3").querySelector(".oks").innerHTML = checkLabel(set);
      showChecked();
      fillSheets();
      if (checkedAway(set, $("ia-status").value)) leave(set, e.target.closest("section.set"));
      return;
    }
    if (e.target.classList.contains("setagain")) {
      const set = SETS.find((s) => s.id === e.target.dataset.id);
      if (set && e.target.checked) lookedAgain(set, set.rows.filter((p) => p.again), e.target.closest("section.set"));
      return;
    }
    if (e.target.classList.contains("setproblem")) {
      const set = SETS.find((s) => s.id === e.target.dataset.id);
      toggleProblem(set, e.target.checked);
      showChecked();
      // the view of rows to look at again keeps problem sets
      if ($("ia-status").value !== "again") leave(set, e.target.closest("section.set"));
      return;
    }
    if (e.target.classList.contains("acell") || e.target.classList.contains("aslot")) {
      // the ancestor at the top of a table, typed in: changed in every row of the set
      const section = e.target.closest("section.set");
      const hit = hits.find((h) => h.set.id === section.dataset.set);
      if (!hit) return;
      const first = hit.rows[0], tops = first.ranks.map((i) => first.cells[i].top);
      if (e.target.classList.contains("aslot")) {
        if (!e.target.value.trim()) return;
        ancestorIntoColumnInSet(hit.set, +e.target.dataset.slot, +e.target.dataset.n, e.target.value, tops);
      } else {
        renameAncestorInSet(hit.set, +e.target.dataset.k, e.target.dataset.seg, e.target.value);
      }
      return;
    }
    const tr = e.target.closest("tr[data-key]");
    if (!tr) return;
    const pair = pairs.get(tr.dataset.key);
    if (e.target.classList.contains("slotin")) {
      // a segment typed into this row's gap in a green or outlined column
      if (!e.target.value.trim()) return;
      snapshot(pair);
      const msg = insertReflex(pair.cells, +e.target.dataset.slot, +e.target.dataset.n, e.target.value, e.target.dataset.green === "1");
      if (msg) { UNDO.pop(); say(msg, true); return; }
      setRanks(pair);
      save(pair);
      redraw(pair, e.target);
      return;
    }
    if (e.target.classList.contains("cell")) {
      const i = +e.target.dataset.i, cell = pair.cells[i], value = clean(e.target.value);
      if (!cell || value === cell.bottom) return;
      snapshot(pair);
      if (isMark(value) || isMark(cell.bottom) || pair.cells.some((c) => isMark(c.bottom))) {
        // a mark put in, changed or taken out: its partner cells read differently too, so the
        // whole row is drawn again
        cell.bottom = value;
        if (cell.top === ADDED && value === GAP) { cell.morph = false; tidy(pair.cells); setRanks(pair); }
        save(pair);
        redraw(pair, e.target);
        return;
      }
      if (cell.top === ADDED) {
        // a suffix or unplaced segment emptied leaves its column empty in this row (the row's
        // later segments keep their columns)
        if (value === GAP) {
          cell.bottom = GAP;
          cell.morph = false;
          tidy(pair.cells);
          setRanks(pair);
          save(pair);
          redraw(pair, e.target);
          return;
        }
        cell.bottom = value;
        save(pair);
        return;
      }
      cell.bottom = value;
      const td = e.target.closest("td");
      const was = pair.baseRanks[pair.ranks.indexOf(i)];
      td.classList.toggle("lost", cell.bottom === GAP);
      td.classList.toggle("c", cell.bottom !== GAP && cell.bottom !== cell.top);
      td.classList.toggle("fix", !was || was.bottom !== cell.bottom || !sameMorph(was, cell));
    } else if (e.target.classList.contains("exclude")) {
      snapshot(pair);
      pair.status = e.target.checked ? "excluded" : (/excluded/.test(pair.base[3]) ? "machine" : pair.base[3]);
      tr.classList.toggle("ex", e.target.checked);
    } else if (e.target.classList.contains("uncertain")) {
      snapshot(pair);
      pair.status = e.target.checked ? "uncertain" : (pair.base[3] === "uncertain" ? "machine" : pair.base[3]);
      save(pair);
      showChecked();
      if ($("ia-status").value !== "edited") {
        const section = tr.closest("section.set");
        tr.remove();
        if (!section.querySelector("tbody tr")) section.remove();
      }
      return;
    } else if (e.target.classList.contains("note")) {
      snapshot(pair);
      pair.note = e.target.value.trim();
    } else return;
    save(pair);
  });
  // in a segment cell: Enter goes to the next cell, Esc leaves the cell (so that the keys
  // below work again)
  $("ia-sets").addEventListener("keydown", (e) => {
    const input = e.target;
    if (input.classList && input.classList.contains("ia-num")) {
      // a morpheme's number: Enter takes it and goes to the next number, Esc leaves it as it was
      if (e.key !== "Enter" && e.key !== "Escape") return;
      e.preventDefault();
      const all = [...input.closest("section.set").querySelectorAll("input.ia-num")];
      const next = e.key === "Enter" ? all[all.indexOf(input) + 1] : null;
      if (e.key === "Escape") input.value = input.defaultValue;
      input.blur();
      if (next) next.focus();
      return;
    }
    if (input.classList && (input.classList.contains("acell") || input.classList.contains("aslot"))) {
      // the ancestor's boxes: Enter makes the change, Esc leaves the box as it was
      if (e.key !== "Enter" && e.key !== "Escape") return;
      e.preventDefault();
      if (e.key === "Escape") input.value = input.defaultValue;
      input.blur();
      return;
    }
    if (input.classList && input.classList.contains("anew")) {
      // the box for a segment to add to the ancestor
      if (e.key !== "Enter" && e.key !== "Escape") return;
      e.preventDefault();
      const section = input.closest("section.set");
      const hit = hits.find((h) => h.set.id === section.dataset.set);
      if (!hit) return;
      if (e.key === "Escape" || !input.value.trim()) { redrawSet(hit.set); return; }
      const first = hit.rows[0], tops = first.ranks.map((i) => first.cells[i].top);
      if (input.dataset.slot !== undefined) ancestorIntoColumnInSet(hit.set, +input.dataset.slot, +input.dataset.n, input.value, tops);
      else insertAncestorInSet(hit.set, +input.dataset.pos, input.value, tops);
      return;
    }
    if (!input.classList || !input.classList.contains("cell")) return;
    if (e.key === "Escape") {
      e.preventDefault();
      input.blur();
      return;
    }
    if (e.key !== "Enter") return;
    const tr = input.closest("tr[data-key]");
    e.preventDefault();
    const all = [...$("ia-sets").querySelectorAll("input.cell")];
    const next = all[all.indexOf(input) + 1];
    const nextRow = next && next.closest("tr[data-key]"), nextI = next ? +next.dataset.i : 0;
    input.blur();
    if (next && next.isConnected) next.focus();
    // the row was drawn again (an emptied suffix was taken out): find the cell anew
    else if (nextRow) focusCell(pairs.get(nextRow.dataset.key), nextRow === tr ? nextI - 1 : nextI);
  });
  // keys while editing, when no text field has the cursor: M switches morphology mode on or
  // off, 1 to 9 pick the morpheme in it, G gap mode, Esc goes back to typing, U takes back the
  // last change
  window.addEventListener("keydown", (e) => {
    if (!editing || e.ctrlKey || e.metaKey || e.altKey) return;
    const t = e.target;
    if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) && t.type !== "checkbox")) return;
    const key = e.key.toLowerCase();
    if (gapping && picked && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
      const pair = pairs.get(picked.key);
      const tr = [...$("ia-sets").querySelectorAll("tr[data-key]")].find((t) => t.dataset.key === picked.key);
      if (pair && tr && pair.cells[picked.i]) {
        e.preventDefault();
        step(pair, picked.i, e.key === "ArrowLeft" ? -1 : 1, tr);
        return;
      }
    }
    if (key === "m") setTool(!brush, false);
    else if (key === "g") setTool(false, !gapping);
    else if (brush && /^[1-9]$/.test(key)) pickMorpheme(+key);
    else if (key === "escape" && (brush || gapping)) setTool(false, false);
    else if (key === "u") undoLast();
    else return;
    e.preventDefault();
  });
  // ------------------------------------------------------------- dragging
  // While editing, in any mode, a reflex segment dragged within its row goes onto a gap under
  // an ancestor segment, or into a green or outlined column (before the segment the row has
  // there, or after its others); an ancestor letter dragged onto a green or outlined column
  // goes there in every row of the set. A drag starts once the pointer leaves the cell, so a
  // click still types, marks, or moves as before. + in typing mode adds an empty column.
  let drag = null, swallowClick = false;
  function dragSource(el) {
    if (!editing || !el.closest) return null;
    if (el.closest("button.cadd, button.crem, button.aseam, button.aadd, button.adel, button.aput, button.cdel, input.anew, input.slotin, input.aslot, input.ia-num, td.tools")) return null;
    const td = el.closest("td.seg");
    if (td) {
      const tr = td.closest("tr[data-key]");
      const pair = tr && pairs.get(tr.dataset.key);
      const i = td.dataset.i === undefined ? NaN : +td.dataset.i;
      if (!pair || Number.isNaN(i) || !pair.cells[i] || pair.cells[i].bottom === GAP) return null;
      return { kind: "reflex", el: td, pair, i, label: pair.cells[i].bottom };
    }
    const th = el.closest("tr.anc th[data-k]");
    if (th) {
      const hit = hits.find((h) => h.set.id === th.closest("section.set").dataset.set);
      if (!hit) return null;
      return { kind: "ancestor", el: th, hit, k: +th.dataset.k, label: th.dataset.seg };
    }
    return null;
  }
  // the cell under the pointer that the dragged segment can go to, if any
  function dropTarget(source, x, y) {
    const el = document.elementFromPoint(x, y);
    if (!el || !el.closest) return null;
    if (source.kind === "reflex") {
      const td = el.closest("td.seg");
      if (!td || td.closest("tr") !== source.el.closest("tr")) return null;
      if (td.dataset.slot !== undefined) return { el: td, target: { kind: "added", p: +td.dataset.slot, n: +td.dataset.n } };
      if (td.dataset.i === undefined) return null;
      const i = +td.dataset.i, p = source.pair.ranks.indexOf(i);
      if (p < 0) return null;
      return { el: td, target: { kind: "rank", p }, full: i !== source.i && source.pair.cells[i].bottom !== GAP };
    }
    const th = el.closest("tr.anc th.add[data-slot]");
    if (!th || th.closest("section.set") !== source.el.closest("section.set")) return null;
    return { el: th, target: { p: +th.dataset.slot, n: +th.dataset.n } };
  }
  function endDrag(d) {
    if (d.ghost) d.ghost.remove();
    if (d.over) d.over.classList.remove("dropok", "dropno");
    d.source.el.classList.remove("dragfrom");
    document.body.classList.remove("ia-dragging");
  }
  $("ia-sets").addEventListener("pointerdown", (e) => {
    if (e.button !== 0 || e.pointerType === "touch") return;
    const source = dragSource(e.target);
    drag = source ? { source, on: false, ghost: null, over: null } : null;
  });
  window.addEventListener("pointermove", (e) => {
    if (!drag) return;
    if (!drag.on) {
      const r = drag.source.el.getBoundingClientRect();
      if (e.clientX >= r.left - 2 && e.clientX <= r.right + 2 && e.clientY >= r.top - 2 && e.clientY <= r.bottom + 2) return;
      if (!drag.source.el.isConnected) { drag = null; return; }
      drag.on = true;
      const active = document.activeElement;
      if (active && active !== document.body && active.blur) active.blur();
      drag.ghost = document.createElement("div");
      drag.ghost.className = "ia-ghost";
      drag.ghost.textContent = drag.source.label;
      document.body.appendChild(drag.ghost);
      document.body.classList.add("ia-dragging");
      drag.source.el.classList.add("dragfrom");
    }
    const selection = window.getSelection && window.getSelection();
    if (selection) selection.removeAllRanges();
    drag.ghost.style.left = `${e.clientX + 12}px`;
    drag.ghost.style.top = `${e.clientY + 8}px`;
    const hit = dropTarget(drag.source, e.clientX, e.clientY);
    if (drag.over && (!hit || drag.over !== hit.el)) drag.over.classList.remove("dropok", "dropno");
    drag.over = hit ? hit.el : null;
    if (hit) hit.el.classList.add(hit.full ? "dropno" : "dropok");
  });
  window.addEventListener("pointerup", (e) => {
    const d = drag;
    drag = null;
    if (!d || !d.on) return;
    endDrag(d);
    // the click that ends a drag does nothing else
    swallowClick = true;
    setTimeout(() => { swallowClick = false; }, 0);
    if (!d.source.el.isConnected) return;
    const hit = dropTarget(d.source, e.clientX, e.clientY);
    if (!hit) {
      say(d.source.kind === "reflex"
        ? "Drop the segment on a gap in its own row, or on a green or outlined column; + adds an empty column"
        : "Drop the ancestor letter on a green or outlined column at the top of its table; + adds an empty column", true);
      return;
    }
    if (d.source.kind === "reflex") {
      const pair = d.source.pair;
      snapshot(pair);
      const msg = moveReflex(pair.cells, d.source.i, hit.target);
      if (msg) { UNDO.pop(); say(msg, true); return; }
      setRanks(pair);
      save(pair);
      redraw(pair, d.source.el);
      say(`${d.source.label} moved; U takes it back`);
      return;
    }
    const { hit: table, k, label } = d.source;
    const first = table.rows[0], tops = first.ranks.map((i) => first.cells[i].top);
    moveAncestorInSet(table.set, k, hit.target.p, hit.target.n, tops, label);
  });
  window.addEventListener("pointercancel", () => { if (drag && drag.on) endDrag(drag); drag = null; });
  // a button clicked straight after typing in a box: leaving the box draws the table again, and
  // the browser gives no click to a button that is gone by the time the mouse is let go. The
  // same button of the new table is clicked in its place, if the columns are still the same
  let pressed = null;
  const columnsOf = (section) => [...section.querySelectorAll("tr.anc th")].map((th) => JSON.stringify(th.dataset)).join();
  const nameOf = (b) => [b.className, JSON.stringify(b.dataset), b.closest("tbody") ? b.closest("tr").dataset.key : ""].join("\t");
  $("ia-sets").addEventListener("pointerdown", (e) => {
    const b = e.button === 0 ? e.target.closest("button") : null, section = b && b.closest("section.set");
    pressed = section ? { b, id: section.dataset.set, columns: columnsOf(section), x: e.clientX, y: e.clientY } : null;
  });
  window.addEventListener("pointerup", (e) => {
    const was = pressed;
    pressed = null;
    if (!was || was.b.isConnected || Math.hypot(e.clientX - was.x, e.clientY - was.y) > 5) return;
    const section = [...$("ia-sets").querySelectorAll("section.set")].find((s) => s.dataset.set === was.id);
    if (!section || columnsOf(section) !== was.columns) return;
    const same = [...section.querySelectorAll("button")].find((b) => nameOf(b) === nameOf(was.b));
    if (same) same.click();
  });
  $("ia-sets").addEventListener("click", (e) => {
    if (!swallowClick) return;
    swallowClick = false;
    e.stopPropagation();
    e.preventDefault();
  }, true);
  // no native dragging of the text in a box while editing
  $("ia-sets").addEventListener("dragstart", (e) => { if (editing) e.preventDefault(); });

  window.addEventListener("online", flush);
  start().catch((e) => {
    $("ia-sets").innerHTML = `<div class="empty">The alignments could not be loaded (${esc(e.message)}). Reload the page to try again.</div>`;
  });
})();
