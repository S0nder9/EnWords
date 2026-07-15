const RuStemmer = (function () {
  const VOWEL = /[аеиоуыэюя]/;

  const PERFECTIVE_GERUND_1 = /(в|вши|вшись)$/;
  const PERFECTIVE_GERUND_1_PREV = /[ая]$/;
  const PERFECTIVE_GERUND_2 = /(ив|ивши|ившись|ыв|ывши|ывшись)$/;

  const ADJECTIVE =
    /(ее|ие|ые|ое|ими|ыми|ей|ий|ый|ой|ем|им|ым|ом|его|ого|ему|ому|их|ых|ую|юю|ая|яя|ою|ею)$/;

  const PARTICIPLE_1 = /(ем|нн|вш|ющ|щ)$/;
  const PARTICIPLE_1_PREV = /[ая]$/;
  const PARTICIPLE_2 = /(ивш|ывш|ующ)$/;

  const REFLEXIVE = /(ся|сь)$/;

  const VERB_1 = /(ла|на|ете|йте|ли|й|л|ем|н|ло|но|ет|ют|ны|ть|ешь|нно)$/;
  const VERB_1_PREV = /[ая]$/;
  const VERB_2 =
    /(ила|ыла|ена|ейте|уйте|ите|или|ыли|ей|уй|ил|ыл|им|ым|ен|ило|ыло|ено|ят|ует|уют|ит|ыт|ены|ить|ыть|ишь|ую|ю)$/;

  const NOUN =
    /(а|ев|ов|ие|ье|е|иями|ями|ами|еи|ии|и|ей|ой|ий|й|иям|ям|ием|ем|ам|ом|о|у|ах|иях|ях|ы|ь|ию|ью|ю|ия|ья|я)$/;

  const SUPERLATIVE = /(ейше|ейш)$/;
  const DERIVATIONAL = /(ость|ост)$/;

  function findRvStart(word) {
    const m = word.match(VOWEL);
    return m ? m.index + 1 : word.length;
  }

  function stem(word) {
    if (!word || word.length < 3) return word;
    const rvStart = findRvStart(word);
    const prefix = word.slice(0, rvStart);
    let rv = word.slice(rvStart);

    let removed = false;

    if (PERFECTIVE_GERUND_2.test(rv)) {
      rv = rv.replace(PERFECTIVE_GERUND_2, "");
      removed = true;
    } else {
      const withoutShort = rv.replace(PERFECTIVE_GERUND_1, "");
      if (withoutShort !== rv && PERFECTIVE_GERUND_1_PREV.test(withoutShort)) {
        rv = withoutShort;
        removed = true;
      }
    }

    if (!removed) {
      rv = rv.replace(REFLEXIVE, "");

      if (PARTICIPLE_2.test(rv)) {
        rv = rv.replace(PARTICIPLE_2, "").replace(ADJECTIVE, "");
        removed = true;
      } else {
        const withoutShort = rv.replace(PARTICIPLE_1, "");
        if (withoutShort !== rv && PARTICIPLE_1_PREV.test(withoutShort)) {
          rv = withoutShort.replace(ADJECTIVE, "");
          removed = true;
        } else if (ADJECTIVE.test(rv)) {
          rv = rv.replace(ADJECTIVE, "");
          removed = true;
        }
      }

      if (!removed) {
        if (VERB_2.test(rv)) {
          rv = rv.replace(VERB_2, "");
          removed = true;
        } else {
          const withoutShort = rv.replace(VERB_1, "");
          if (withoutShort !== rv && VERB_1_PREV.test(withoutShort)) {
            rv = withoutShort;
            removed = true;
          }
        }
      }

      if (!removed) {
        rv = rv.replace(NOUN, "");
      }
    }

    rv = rv.replace(/и$/, "");
    rv = rv.replace(DERIVATIONAL, "");
    rv = rv.replace(SUPERLATIVE, "");
    rv = rv.replace(/нн$/, "н");
    rv = rv.replace(/ь$/, "");

    return prefix + rv;
  }

  return { stem };
})();
