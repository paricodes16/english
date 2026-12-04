/* =====================================================================
   BRAINSTREAK: syllogism engine. No browser code, so it can be tested in Node.

   How it decides: three groups (A, B, C) divide the world into 7 regions
   (A only, B only, A and B only, C only, ...). A "world" says which regions
   have at least one member. A conclusion FOLLOWS only if it is true in EVERY
   world that fits the statements. This is the same as checking every possible
   Venn diagram, so there are no hand-written rules to get wrong.

   Convention used by most aptitude tests: every group named is assumed to have
   at least one member. So "All A are B" also gives "Some A are B".
   ===================================================================== */
(function () {
  var BS = (globalThis.BS = globalThis.BS || {});

  // Region numbers: bit 0 = in A, bit 1 = in B, bit 2 = in C. Region 7 is "in all three".
  function inSet(region, s) { return (region >> s) & 1; }

  // A statement is { t: 'all' | 'some' | 'no' | 'somenot', x: setIndex, y: setIndex }
  function holds(st, occupied) {
    var X = st.x, Y = st.y;
    switch (st.t) {
      case 'all': return !occupied.some(function (r) { return inSet(r, X) && !inSet(r, Y); });
      case 'no': return !occupied.some(function (r) { return inSet(r, X) && inSet(r, Y); });
      case 'some': return occupied.some(function (r) { return inSet(r, X) && inSet(r, Y); });
      case 'somenot': return occupied.some(function (r) { return inSet(r, X) && !inSet(r, Y); });
    }
    return false;
  }

  // Every way of choosing which of the 7 regions are occupied, with all three groups non-empty
  var WORLDS = [];
  (function () {
    for (var mask = 1; mask < 128; mask++) {
      var occ = [];
      for (var r = 1; r <= 7; r++) if (mask & (1 << (r - 1))) occ.push(r);
      if ([0, 1, 2].every(function (s) { return occ.some(function (r2) { return inSet(r2, s); }); })) WORLDS.push(occ);
    }
  })();

  function worldsFor(premises) {
    return WORLDS.filter(function (w) { return premises.every(function (p) { return holds(p, w); }); });
  }

  function smallest(list) {
    return list.slice().sort(function (a, b) { return a.length - b.length; })[0] || null;
  }

  BS.OUTCOMES = ['only1', 'only2', 'either', 'neither', 'both'];
  BS.OUTCOME_LABELS = ['Only conclusion I follows', 'Only conclusion II follows', 'Either I or II follows', 'Neither I nor II follows', 'Both I and II follow'];

  BS.syl = {
    holds: holds,
    worlds: worldsFor,
    allWorlds: function () { return WORLDS.slice(); },

    // Does the conclusion hold in every world that fits the premises?
    follows: function (premises, concl) {
      var ws = worldsFor(premises);
      return ws.length > 0 && ws.every(function (w) { return holds(concl, w); });
    },

    // Full evaluation of two conclusions
    evaluate: function (premises, c1, c2) {
      var ws = worldsFor(premises);
      var f1 = ws.length > 0 && ws.every(function (w) { return holds(c1, w); });
      var f2 = ws.length > 0 && ws.every(function (w) { return holds(c2, w); });
      // "Either I or II": neither follows alone, but at least one of them is true in every world
      var either = !f1 && !f2 && ws.length > 0 && ws.every(function (w) { return holds(c1, w) || holds(c2, w); });
      var outcome = f1 && f2 ? 'both' : f1 ? 'only1' : f2 ? 'only2' : either ? 'either' : 'neither';
      return {
        worlds: ws, f1: f1, f2: f2, either: either, outcome: outcome,
        // a simple diagram in which the conclusion is false (null if it always holds)
        counter1: smallest(ws.filter(function (w) { return !holds(c1, w); })),
        counter2: smallest(ws.filter(function (w) { return !holds(c2, w); })),
        minimal: smallest(ws)
      };
    },

    text: function (st, names) {
      var X = names[st.x], Y = names[st.y];
      switch (st.t) {
        case 'all': return 'All ' + X + ' are ' + Y + '.';
        case 'some': return 'Some ' + X + ' are ' + Y + '.';
        case 'no': return 'No ' + X + ' are ' + Y + '.';
        case 'somenot': return 'Some ' + X + ' are not ' + Y + '.';
      }
      return '';
    }
  };
})();
