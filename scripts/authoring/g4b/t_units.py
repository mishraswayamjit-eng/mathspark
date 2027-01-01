"""Grade 4 Decimal Units of Measurement (gr4_units): new questions, IPM style.

Metric units the Grade 4 way: kilo, hecto, deca, deci, centi and milli, changing between them,
writing a mixed amount as a decimal of the big unit, containers, equal groups and stacks. Every
lesson first writes the units as a given line ("3 hm + 4 dam + 5 m = ? m"), names each unit fact
on its own line ("1 hm = 100 m") and works with plain sums, the shape the unit ladder reads.
All arithmetic is exact (Fraction); answers are printed with fmt().
"""
from fractions import Fraction as F

from lib import MARK, Q, W, beat, choose, fmt, need, pick, slip, wslip

NAMES = ["Riya", "Arjun", "Meera", "Kabir", "Isha", "Dev", "Anaya", "Rohan", "Sara", "Vihaan", "Tara", "Aarav"]

# families: (big, middle, small) with their sizes in the small unit, and the words
FAMILIES = [
    (("hm", 100), ("dam", 10), ("m", 1), "metres"),
    (("km", 1000), ("hm", 100), ("dam", 10), "decametres"),
    (("m", 100), ("dm", 10), ("cm", 1), "centimetres"),
    (("hg", 100), ("dag", 10), ("g", 1), "grams"),
]
WORD = {"km": "kilometres", "hm": "hectometres", "dam": "decametres", "m": "metres", "dm": "decimetres",
        "cm": "centimetres", "mm": "millimetres", "kg": "kilograms", "hg": "hectograms", "dag": "decagrams",
        "g": "grams", "litres": "litres", "ml": "millilitres"}
ONE = {"km": "kilometre", "hm": "hectometre", "dam": "decametre", "m": "metre", "dm": "decimetre",
       "cm": "centimetre", "mm": "millimetre", "kg": "kilogram", "hg": "hectogram", "dag": "decagram",
       "g": "gram", "litres": "litre", "ml": "millilitre"}


def said(n, u):
    return "%s %s" % (fmt(n), ONE[u] if n == 1 else WORD[u])


# ── U1: three units into one (deca, hecto, deci) ─────────────────────────────

def u1(rng, level, i):
    (bu, bf), (mu, mf), (su, sf), _ = FAMILIES[i % len(FAMILIES)]
    a, b, c = rng.randint(2, 9), rng.randint(1, 9), rng.randint(1, 9)
    big_ans = level == "Hard" and i % 2 == 1
    total = a * bf + b * mf + c * sf
    if su == "dam":   # km, hm, dam: answer in metres (the sizes are already in metres)
        su2, scale = "m", 1
    else:
        su2, scale = su, 1
    small = total * scale
    # Second way: place value: a, b, c are the digits of the total in the small unit.
    assert small == int("%d%d%d" % (a, b, c)) * (bf // 100) * scale
    given = "%d %s + %d %s + %d %s" % (a, bu, b, mu, c, su)
    if big_ans:
        target_u = bu
        ans_v = F(small, bf * scale)
        ans = "%s %s" % (fmt(ans_v), bu)
        show = lambda v: "%s %s" % (fmt(v), bu)  # noqa: E731
        wrong = [
            slip("%d ÷ %d" % (small, bf * scale // 10), "That divides by %d, not %d: {sum}. Check the place of the point: %d %s is less than %d %s, "
                 "so the answer is just over %d." % (bf * scale // 10, bf * scale, small, su2, a + 1, bu, a), show),
            slip("%d + %s + %s" % (a, fmt(F(b * mf, bf * 10)), fmt(F(c * sf, bf * 10))),
                 "That puts each part one place too far to the right: {sum}. But %d %s is %s %s and %d %s is %s %s." % (
                     b, mu, fmt(F(b * mf, bf)), bu, c, su, fmt(F(c * sf, bf)), bu), show),
            slip("%d × %d + %d × %d + %d × %d" % (a, bf * scale, b, mf * scale, c, sf * scale),
                 "That is the total in %s: {sum}. The question wants %s: divide by %d to change back." % (WORD[su2], WORD[bu], bf * scale), show),
            slip("%d + %d + %d" % (a, b, c), "That just adds the numbers: {sum}. Each unit is a different size.", show),
        ]
        q = "%s = ? %s" % (given, bu)
        q = pick(("u1q", i), ["Find: %s" % q, "Write as %s only: %s" % (WORD[bu], given)])
    else:
        ans = "%d %s" % (small, su2)
        show = lambda v: "%s %s" % (fmt(v), su2)  # noqa: E731
        wrong = [
            slip("%d + %d + %d" % (a, b, c), "That adds the numbers without changing the units: {sum}. A %s is much bigger than a %s." % (
                ONE[bu], ONE[su2]), show),
            slip("%d × %d + %d + %d" % (a, bf * scale // 10, b * mf * scale, c * sf * scale),
                 "That takes 1 %s as %d %s: {sum}. But 1 %s is %d %s, not %d." % (bu, bf * scale // 10, su2, bu, bf * scale, su2, bf * scale // 10), show),
            slip("%d + %d × %d + %d" % (a * bf * scale, b, mf * scale * 10, c * sf * scale),
                 "That takes 1 %s as %d %s: {sum}. But 1 %s is %d %s, not %d." % (mu, mf * scale * 10, su2, mu, mf * scale, su2, mf * scale * 10), show),
            slip("%d × 10" % small, "That multiplies the total by 10: {sum}. Check each change again: 1 %s = %d %s." % (bu, bf * scale, su2), show),
        ]
        q = pick(("u1q", i), ["%s = ? %s" % (given, su2), "How many %s are there in %s?" % (WORD[su2], given.replace(" + ", ", ").rsplit(", ", 1)[0] + " and " + "%d %s" % (c, su))])
        if q.endswith("? %s" % su2):
            q = "Find: " + q
    hints = [
        "Change every part into %s before you add." % WORD[su2],
        "1 %s = %d %s and 1 %s = %d %s." % (bu, bf * scale, su2, mu, mf * scale, su2),
        "A similar one: 2 m + 3 dm + 4 cm = 200 + 30 + 4 = 234 cm.",
    ]
    parts = [(a, bu, bf * scale), (b, mu, mf * scale), (c, su, sf * scale)]
    steps = ["%d %s = %d × %d = %d %s." % (n, u, n, f, n * f, su2) if f > 1 else "%d %s stays %d %s." % (n, u, n, su2) for n, u, f in parts]
    steps = steps[:2] + ["Add: %d + %d + %d = %d %s%s" % (a * bf * scale, b * mf * scale, c * sf * scale, small, su2,
                                                          ("; in %s that is %d ÷ %d = %s." % (WORD[bu], small, bf * scale, fmt(F(small, bf * scale)))) if big_ans else ".")]
    if len(parts) and parts[2][2] > 1:
        steps.insert(2, "%d %s = %d %s." % (c, su, c * sf * scale, su2))
    beats = [
        beat("We have to add %s, %s and %s. Three amounts, in three different units." % (said(a, bu), said(b, mu), said(c, su)),
             W("g", "%s = ? %s" % (given, bu if big_ans else su2), tone="given", label=True)),
        beat("Can we just add %d and %d and %d? Not yet. What must we do first?" % (a, b, c),
             ask=choose("make all the units the same", ["add %d, %d and %d" % (a, b, c), "multiply them all"],
                        "A %s is much bigger than a %s. We must change them into one unit first." % (ONE[bu], ONE[su]))),
        beat("Start with the %s. 1 %s is %d %s, so %s is %d %s." % (WORD[bu], ONE[bu], bf * scale, WORD[su2], said(a, bu), a * bf * scale, WORD[su2]),
             W("f1", "1 %s = %d %s" % (bu, bf * scale, su2), label=True), W("w1", "%d × %d = %d" % (a, bf * scale, a * bf * scale))),
        beat("Now the %s. 1 %s is %d %s, so %s is %d %s." % (WORD[mu], ONE[mu], mf * scale, WORD[su2], said(b, mu), b * mf * scale, WORD[su2]),
             W("f2", "1 %s = %d %s" % (mu, mf * scale, su2), label=True), W("w2", "%d × %d = %d" % (b, mf * scale, b * mf * scale))),
    ]
    if sf * scale > 1:
        beats.append(beat("And 1 %s is %d %s, so %s is %d %s." % (ONE[su], sf * scale, WORD[su2], said(c, su), c * sf * scale, WORD[su2]),
                          W("f3", "1 %s = %d %s" % (su, sf * scale, su2), label=True), W("w3", "%d × %d = %d" % (c, sf * scale, c * sf * scale))))
    beats += [
        beat("Now everything is in %s, so we can add. %d plus %d is %d." % (WORD[su2], a * bf * scale, b * mf * scale, a * bf * scale + b * mf * scale),
             W("s1", "%d + %d = %d" % (a * bf * scale, b * mf * scale, a * bf * scale + b * mf * scale))),
        beat("And %d more makes %d. So the total is %d %s." % (c * sf * scale, small, small, WORD[su2]),
             W("s2", "%d + %d = %d" % (a * bf * scale + b * mf * scale, c * sf * scale, small)),
             *([] if big_ans else [W("ans", ans, tone="answer", label=True), MARK("ans", ans)])),
    ]
    if big_ans:
        beats.append(beat("The question wants %s. 1 %s is %d %s, so divide by %d. %d divided by %d is %s." % (
            WORD[bu], ONE[bu], bf * scale, WORD[su2], bf * scale, small, bf * scale, fmt(ans_v)),
            W("d", "%d ÷ %d = %s" % (small, bf * scale, fmt(ans_v))), W("ans", ans, tone="answer", label=True), MARK("ans", ans)))
    beats.append(beat("Remember: same units first, then add. Never just push the numbers together."))
    return Q("three-units-into-one", level, q, (ans, "Yes! %d + %d + %d = %d %s%s." % (
        a * bf * scale, b * mf * scale, c * sf * scale, small, su2, (", which is %s" % ans) if big_ans else "")),
        wrong, hints, steps, beats, board="ladder")


# ── U2: a mixed amount as a decimal of the big unit ──────────────────────────

PAIRS = [("kg", "g", 1000, "A bag of rice weighs"), ("km", "m", 1000, "A cycle track is"), ("litres", "ml", 1000, "A can holds"),
         ("m", "cm", 100, "A rope is")]


def u2(rng, level, i):
    bu, su, f, lead = PAIRS[i % len(PAIRS)]
    a = rng.randint(2, 19)
    if level == "Easy":
        s = rng.randint(1, 9) * (f // 10)
    elif level == "Medium":
        s = rng.randint(11, 99) if f == 1000 else rng.randint(1, 9)
        need(s % 10 != 0)
    else:
        s = rng.randint(1, 9) if f == 1000 else rng.randint(1, 9)
    v = a + F(s, f)
    ans = "%s %s" % (fmt(v), bu)
    # Second way: all in the small unit, then divide.
    assert F(a * f + s, f) == v
    places = len(str(f)) - 1
    show = lambda w: "%s %s" % (fmt(w), bu)  # noqa: E731
    why = "%d %s is %s of a %s, because %d %s make 1 %s. So it takes %d places after the point." % (
        s, su, fmt(F(s, f)), ONE[bu], f, WORD[su], ONE[bu], places)
    wrong = [
        slip("%d + %d ÷ %d" % (a, s, 10 ** len(str(s))), "That puts %d straight after the point: {sum}. Count the places: %s" % (s, why), show),
        slip("%d + %d ÷ %d" % (a, s, f * 10), "That uses one place too many: {sum}. Count the places: %s" % why, show),
        slip("%d ÷ %d" % (a * f + s, f // 10), "That divides %d %s by %d, not by %d: {sum}. Count the places: %s" % (a * f + s, su, f // 10, f, why), show),
        slip("%s × 10" % fmt(v), "That moves the point the wrong way: {sum}. Count the places: %s" % why, show),
        slip("%s + 1" % fmt(v), "That adds 1 to the whole %s: {sum}. The whole %s stay %d." % (WORD[bu], WORD[bu], a), show),
    ]
    amount = "%d %s %d %s" % (a, bu, s, su)
    if bu == "litres":
        amount = "%d litres %d ml" % (a, s)
    q = "%s %s. What is this in %s?" % (lead, amount, WORD[bu])
    hints = [
        "The %d %s stay as they are. Change the %d %s into a part of a %s." % (a, WORD[bu], s, WORD[su], ONE[bu]),
        "%d %s make 1 %s, so divide %d by %d." % (f, WORD[su], ONE[bu], s, f),
        "A similar one: 4 km 75 m = 4 + 0.075 = 4.075 km.",
    ]
    steps = [
        "%d %s make 1 %s, so %d %s = %d ÷ %d = %s %s." % (f, su, ONE[bu], s, su, s, f, fmt(F(s, f)), bu),
        "Add the whole %s: %d + %s = %s." % (WORD[bu], a, fmt(F(s, f)), fmt(v)),
        "So it is %s." % ans,
    ]
    beats = [
        beat("We have %s. We want it as one decimal number of %s." % (amount.replace(" " + bu, " " + WORD[bu], 1).replace(" " + su, " " + WORD[su]) if bu != "litres" else "%d litres %d millilitres" % (a, s), WORD[bu]),
             W("g", "%s = ? %s" % (amount, bu), tone="given", label=True)),
        beat("The %d %s stay as they are. It is the %d %s we must change. How many %s make 1 %s?" % (a, WORD[bu], s, WORD[su], WORD[su], ONE[bu]),
             ask=choose(str(f), [str(f // 10), str(f * 10)], "1 %s is %d %s." % (ONE[bu], f, WORD[su]))),
        beat("%d %s make 1 %s. So we divide the %s by %d." % (f, WORD[su], ONE[bu], WORD[su], f),
             W("f", "%d %s = 1 %s" % (f, su, bu if bu != "litres" else "litre"), label=True), W("d", "%d ÷ %d = %s" % (s, f, fmt(F(s, f))))),
        beat("%d divided by %d is %s. Dividing by %d moves the digits %d places, so %s." % (
            s, f, fmt(F(s, f)), f, places, "zeros stand in front where needed" if len(str(s)) < places else "no zero is needed in front")),
        beat("Now join it to the %d whole %s. %d plus %s is %s." % (a, WORD[bu], a, fmt(F(s, f)), fmt(v)),
             W("j", "%d + %s = %s" % (a, fmt(F(s, f)), fmt(v)))),
        beat("So it is %s %s." % (fmt(v), WORD[bu]), W("ans", ans, tone="answer", label=True), MARK("ans", ans)),
        beat("Remember: %s to %s means %d decimal places. Fill any empty place with a 0." % (WORD[su], WORD[bu], places)),
    ]
    return Q("mixed-to-decimal", level, q, (ans, "Yes! %d %s = %s %s, so the amount is %s." % (s, su, fmt(F(s, f)), bu, ans)),
             wrong, hints, steps, beats, board="ladder")


# ── U3: a decimal amount into the small unit ─────────────────────────────────

def u3(rng, level, i):
    bu, su, f, lead = PAIRS[(i + 1) % len(PAIRS)]
    a = rng.randint(1, 15)
    if f == 1000:
        frac = rng.choice([F(rng.randint(1, 9), 100), F(rng.randint(1, 9), 1000), F(rng.randint(11, 99), 1000), F(rng.randint(1, 9), 10)])
    else:
        frac = rng.choice([F(rng.randint(1, 9), 100), F(rng.randint(1, 9), 10)])
    v = a + frac
    ans_n = v * f
    assert ans_n.denominator == 1
    ans = "%s %s" % (fmt(ans_n), su)
    # Second way: whole part and decimal part separately.
    assert a * f + frac * f == ans_n
    dec = fmt(v)
    show = lambda w: "%s %s" % (fmt(w), su)  # noqa: E731
    after = dec.split(".")[1]
    reads = a * f + int(after)
    wrong = [
        slip("%s × %d" % (dec, f // 10), "That multiplies by %d: {sum}. But 1 %s is %d %s, not %d. Move the digits %d places." % (
            f // 10, ONE[bu], f, WORD[su], f // 10, len(str(f)) - 1), show),
        slip("%s × %d" % (dec, 10 ** len(after)), "That just drops the point: {sum}. That is not the same as multiplying by %d. "
             "Fill the empty places with zeros." % f, show),
        (slip("%d × %d + %d" % (a, f, int(after)), "That reads the %s after the point as %d %s: {sum}. But the part after the point is %s of a %s, "
              "which is %s %s." % (after, int(after), WORD[su], fmt(frac), ONE[bu], fmt(frac * f), WORD[su]), show)
         if reads != ans_n else
         slip("%d × %d" % (a, f), "That leaves out the part after the point: {sum}. The part after the point is %s of a %s, which is %s %s." % (
             fmt(frac), ONE[bu], fmt(frac * f), WORD[su]), show)),
        slip("%s × %d" % (dec, f * 10), "That multiplies by %d, not %d: {sum}. But 1 %s is %d %s." % (f * 10, f, ONE[bu], f, WORD[su]), show),
    ]
    q = pick(("u3q", i), ["%s %s %s. How many %s is that?" % (lead, dec, bu, WORD[su]), "%s %s = ? %s" % (dec, bu, su)])
    if q.startswith(dec):
        q = "Fill in the blank: " + q
    hints = [
        "1 %s is %d %s. Multiply by %d." % (ONE[bu], f, WORD[su], f),
        "Multiplying by %d moves every digit %d places to the left. Fill empty places with zeros." % (f, len(str(f)) - 1),
        "A similar one: 2.05 kg = 2.05 × 1000 = 2050 g.",
    ]
    steps = [
        "1 %s = %d %s." % (bu if bu != "litres" else "litre", f, su),
        "%s × %d = %s." % (dec, f, fmt(ans_n)),
        "So it is %s." % ans,
    ]
    beats = [
        beat("We want to write %s %s in %s." % (dec, WORD[bu], WORD[su]),
             W("g", "%s %s = ? %s" % (dec, bu, su), tone="given", label=True)),
        beat("Which is the smaller unit?",
             ask=choose("a %s" % ONE[su], ["a %s" % ONE[bu], "they are the same"],
                        "A %s is much smaller than a %s, so we will need many of them." % (ONE[su], ONE[bu]))),
        beat("Small units mean we need more of them. 1 %s is %d %s." % (ONE[bu], f, WORD[su]),
             W("f", "1 %s = %d %s" % (bu if bu != "litres" else "litre", f, su), label=True)),
        beat("So we multiply %s by %d. The digits slide %d places to the left, and zeros fill any empty places. That gives %s." % (
            dec, f, len(str(f)) - 1, fmt(ans_n)), W("m", "%s × %d = %s" % (dec, f, fmt(ans_n)))),
        beat("Check it in two parts: %d whole %s are %d %s, and %s of a %s is %s more." % (a, WORD[bu], a * f, WORD[su], fmt(frac), ONE[bu], fmt(frac * f)),
             W("c0", "%s = %d + %s" % (dec, a, fmt(frac))), W("c1", "%d × %d = %d" % (a, f, a * f)),
             W("c2", "%d + %s = %s" % (a * f, fmt(frac * f), fmt(ans_n)))),
        beat("So %s %s is %s %s." % (dec, WORD[bu], fmt(ans_n), WORD[su]), W("ans", ans, tone="answer", label=True), MARK("ans", ans)),
        beat("Big unit to small unit: multiply. The number of %s is always bigger than the number of %s." % (WORD[su], WORD[bu])),
    ]
    return Q("decimal-to-small-unit", level, q, (ans, "Yes! %s × %d = %s." % (dec, f, fmt(ans_n))), wrong, hints, steps, beats, board="ladder")


# ── U4: containers ───────────────────────────────────────────────────────────

def u4(rng, level, i):
    what = pick(("u4w", i), [("drum", "water", "glasses"), ("can", "milk", "cups"), ("tank", "juice", "bottles"), ("jar", "oil", "small bottles")])
    box, liquid, small = what
    g = rng.choice([125, 200, 250, 300, 400, 500, 750]) if level != "Easy" else rng.choice([200, 250, 500])
    half = level == "Hard" and i % 2 == 0
    L = rng.randint(2, 20)
    total_ml = L * 1000 + (500 if half else 0)
    need(total_ml % g == 0)
    n = total_ml // g
    need(n >= 4)
    # Second way: how many in one litre, times the litres.
    per = F(1000, g)
    assert per * F(total_ml, 1000) == n
    amount = "%d litres 500 ml" % L if half else "%d litres" % L
    q = "A %s holds %s of %s. How many %s of %d ml each can be filled from it?" % (box, amount, liquid, small, g)
    per_litre = wslip("1000 ÷ %d" % g, "That is how many fill just 1 litre: {sum}. The %s holds %s: change it all into millilitres, %d ml." % (
        box, amount, total_ml))
    given_l = (str(L), "%d is the number of litres, not the number of %s. Change %s into millilitres, then divide by %d." % (L, small, amount, g))
    wrong = [
        slip("%d ÷ %d" % (total_ml * 10, g), "That changes 1 litre into 10000 ml: {sum}. But 1 litre is 1000 ml. Check the change of units."),
        wslip("%d ÷ %d" % (total_ml - 1000, g), "That leaves out 1 litre of the %s: {sum}. Change all of %s into millilitres." % (liquid, amount))
        or (half and wslip("%d ÷ %d" % (total_ml - 500, g), "That leaves out the 500 ml: {sum}. Change all of %s into millilitres." % amount))
        or per_litre or given_l,
        wslip("%d ÷ %d" % (L * 100 + (50 if half else 0), g), "That changes 1 litre into 100 ml: {sum}. But 1 litre is 1000 ml, not 100 ml.")
        or per_litre or given_l,
        ("%d" % (n + 1), "Check it: %d × %d = %d ml, but the %s holds %d ml." % (n + 1, g, (n + 1) * g, box, total_ml)),
        given_l,
    ]
    hints = [
        "Change the %s into millilitres first." % ("litres and millilitres" if half else "litres"),
        "1 litre = 1000 ml. Then count how many %d ml fit." % g,
        "A similar one: 3 litres into 250 ml glasses: 3000 ÷ 250 = 12 glasses.",
    ]
    steps = [
        "%s = %d ml." % (amount, total_ml),
        "%d ÷ %d = %d." % (total_ml, g, n),
        "So %d %s can be filled." % (n, small),
    ]
    beats = [
        beat("A %s holds %s of %s. We fill %s of %d millilitres each. How many?" % (box, amount.replace("ml", "millilitres"), liquid, small, g),
             W("g", "%s. %s of %d ml. How many?" % (amount, small.capitalize(), g), tone="given", label=True)),
        beat("Can we divide %d by %d just like that?" % (L, g),
             ask=choose("no, change to ml first", ["yes", "no, change to kg first"], "The %s is in litres and the %s are in millilitres. Make the units match first." % (liquid, small))),
        beat("1 litre is 1000 millilitres. So %d litres is %d millilitres%s." % (L, L * 1000, ", and 500 more makes %d" % total_ml if half else ""),
             W("f", "1 litre = 1000 ml", label=True), W("m", "%d × 1000 = %d" % (L, L * 1000)),
             *([W("m2", "%d + 500 = %d" % (L * 1000, total_ml))] if half else [])),
    ]
    if per.denominator == 1:
        beats.append(beat("Think of 1 litre first. %d %s of %d make 1000 millilitres." % (per, small, g),
                          W("p", "%d × %d = 1000" % (per, g))))
        beats.append(beat("So %s need %d times as many. How many %d-millilitre %s fit in %d millilitres? %d of them." % (
            amount.replace("ml", "millilitres"), n // int(per) if n % int(per) == 0 else 1, g, small, total_ml, n),
            W("ans0", "%d ÷ %d = %d" % (total_ml, g, n))))
    else:
        beats.append(beat("Now share %d millilitres into %s of %d. %d divided by %d is %d." % (total_ml, small, g, total_ml, g, n),
                          W("ans0", "%d ÷ %d = %d" % (total_ml, g, n))))
    beats += [
        beat("So %d %s can be filled." % (n, small), W("ans", "%d %s" % (n, small), tone="answer", label=True), MARK("ans", str(n))),
        beat("Check: %d %s of %d millilitres make %d millilitres. It fits." % (n, small, g, total_ml), W("c", "%d × %d = %d" % (n, g, total_ml))),
        beat("Same units first, then divide."),
    ]
    # the "n times as many" line above can be muddled when per does not divide n; keep the say simple
    if per.denominator == 1 and n % int(per) != 0:
        beats[4] = beat("Now share %d millilitres into %s of %d. %d divided by %d is %d." % (total_ml, small, g, total_ml, g, n),
                        W("ans0", "%d ÷ %d = %d" % (total_ml, g, n)))
    return Q("containers", level, q, (str(n), "Yes! %s = %d ml, and %d ÷ %d = %d." % (amount, total_ml, total_ml, g, n)),
             wrong, hints, steps, beats, board="ladder")


# ── U5: add mixed lengths, answer in the small unit ──────────────────────────

def u5(rng, level, i):
    name = NAMES[i % len(NAMES)]
    a_km, a_m = rng.randint(1, 4), rng.randint(5, 95)
    b_m = rng.randint(120, 950)
    c = F(rng.randint(11, 39), 10)
    need(c.denominator == 10 or c.denominator == 5 or c.denominator == 2)
    need(a_m % 10 != 0)
    t1 = a_km * 1000 + a_m
    t3 = c * 1000
    total = t1 + b_m + t3
    assert total.denominator == 1
    total = int(total)
    want_km = level == "Hard"
    ans = "%s km" % fmt(F(total, 1000)) if want_km else "%d m" % total
    show = (lambda w: "%s km" % fmt(w)) if want_km else (lambda w: "%s m" % fmt(w))

    def total_of(*parts):
        # a sum of metres, as the option shows it (metres, or kilometres when the question asks)
        return ("(%s) ÷ 1000" if want_km else "%s") % " + ".join("%d" % x for x in parts)
    off = total + 100
    km = (lambda x: fmt(F(x, 1000))) if want_km else (lambda x: "%d" % x)
    wrong = [
        slip(total_of(a_km * 1000 + a_m * 10, b_m, int(t3)), "That takes %d km %d m as %d m: {sum}. But %d km %d m is %d m. The %d metres are just %d." % (
            a_km, a_m, a_km * 1000 + a_m * 10, a_km, a_m, t1, a_m, a_m), show),
        slip(total_of(t1, b_m, int(c * 100)), "That takes %s km as %d m: {sum}. But %s km is %s × 1000 = %d m." % (
            fmt(c), int(c * 100), fmt(c), fmt(c), int(t3)), show),
        slip(total_of(t1, int(t3)), "That leaves out the %d m: {sum}." % b_m, show),
        ("%s" % show(F(off, 1000) if want_km else off), "Check it: %s − %s − %s = %s, but the evening walk is %s %s." % (
            km(off), km(t1), km(b_m), km(off - t1 - b_m), km(int(t3)), "km" if want_km else "m")),
    ]
    q = "On a trek, %s walks %d km %d m in the morning, %d m before lunch and %s km in the evening. How far does %s walk in all, in %s?" % (
        name, a_km, a_m, b_m, fmt(c), "she" if i % 2 == 0 else "he", "kilometres" if want_km else "metres")
    hints = [
        "Change every distance into metres first.",
        "%d km %d m = %d + %d m, and %s km = %s × 1000 m." % (a_km, a_m, a_km * 1000, a_m, fmt(c), fmt(c)),
        "A similar one: 1 km 50 m + 300 m + 0.5 km = 1050 + 300 + 500 = 1850 m.",
    ]
    steps = [
        "%d km %d m = %d m, and %s km = %d m." % (a_km, a_m, t1, fmt(c), int(t3)),
        "Add: %d + %d + %d = %d m." % (t1, b_m, int(t3), total),
    ]
    if want_km:
        steps.append("In kilometres: %d ÷ 1000 = %s km." % (total, fmt(F(total, 1000))))
    beats = [
        beat("%s walks %d kilometres %d metres, then %d metres, then %s kilometres. How far in all?" % (name, a_km, a_m, b_m, fmt(c)),
             W("g", "%d km %d m + %d m + %s km = ? %s" % (a_km, a_m, b_m, fmt(c), "km" if want_km else "m"), tone="given", label=True)),
        beat("The 3 distances are written in 3 different ways. What is the safest plan?",
             ask=choose("change them all into metres", ["add the numbers as they are", "change them all into centimetres"],
                        "Metres is the smallest unit here, and it keeps the numbers whole. Change everything into metres.")),
        beat("1 kilometre is 1000 metres. So %d kilometres %d metres is %d plus %d, which is %d metres." % (a_km, a_m, a_km * 1000, a_m, t1),
             W("f", "1 km = 1000 m", label=True), W("a", "%d + %d = %d" % (a_km * 1000, a_m, t1))),
        beat("%d metres is already in metres. And %s kilometres is %s times 1000, which is %d metres." % (b_m, fmt(c), fmt(c), int(t3)),
             W("b", "%s × 1000 = %d" % (fmt(c), int(t3)))),
        beat("Now add. %d plus %d is %d. Then %d more makes %d metres." % (t1, int(t3), t1 + int(t3), b_m, total),
             W("s1", "%d + %d = %d" % (t1, int(t3), t1 + int(t3))), W("s2", "%d + %d = %d" % (t1 + int(t3), b_m, total))),
    ]
    if want_km:
        beats.append(beat("Back to kilometres: divide by 1000. %d divided by 1000 is %s." % (total, fmt(F(total, 1000))),
                          W("d", "%d ÷ 1000 = %s" % (total, fmt(F(total, 1000))))))
    beats += [
        beat("So %s walks %s in all." % (name, ans.replace("km", "kilometres").replace(" m", " metres")),
             W("ans", ans, tone="answer", label=True), MARK("ans", ans)),
        beat("The plan: everything into the small unit, add, then change back if the question asks."),
    ]
    return Q("add-mixed-lengths", level, q, (ans, "Yes! %d + %d + %d = %d m%s." % (t1, b_m, int(t3), total, (", which is %s" % ans) if want_km else "")),
             wrong, hints, steps, beats, board="ladder")


# ── U6: equal groups in kg and g (or litres and ml) ──────────────────────────

def u6(rng, level, i):
    name = NAMES[(i + 3) % len(NAMES)]
    liquid = i % 2 == 1
    n = rng.randint(3, 9)
    big = rng.randint(1, 6)
    sm = rng.choice([125, 250, 350, 450, 600, 750, 850])
    one = big * 1000 + sm
    total = n * one
    # Second way: the big parts and the small parts separately.
    assert n * big * 1000 + n * sm == total
    if liquid:
        item = pick(("u6l", i), ["bottles of oil", "cans of milk", "jugs of juice"])
        q = "%s buys %d %s. Each holds %d litres %d ml. How many millilitres is that in all?" % (name, n, item, big, sm)
        bu, su, unit = "litres", "ml", "ml"
        g = "%d %s, each %d litres %d ml. Total in ml?" % (n, item.split(" of ")[0], big, sm)
    else:
        item = pick(("u6k", i), ["bags of wheat", "boxes of apples", "sacks of potatoes", "packets of dal"])
        q = "A shop has %d %s. Each weighs %d kg %d g. What is their total weight in grams?" % (n, item, big, sm)
        bu, su, unit = "kg", "g", "g"
        g = "%d %s, each %d kg %d g. Total in grams?" % (n, item.split(" of ")[0], big, sm)
    ans = "%d %s" % (total, unit)
    show = lambda w: "%s %s" % (fmt(w), unit)  # noqa: E731
    wrong = [
        slip("%d × 1000 + %d" % (big, sm), "That is just one: {sum}. There are %d of them, so multiply by %d." % (n, n), show),
        slip("%d × %d + %d" % (n, big * 1000, sm), "That multiplies only the %d %s by %d: {sum}. The %d %s must be multiplied by %d too." % (
            big * 1000, unit, n, sm, unit, n), show),
        slip("%d × (%d + %d)" % (n, big * 100, sm), "That takes 1 %s as 100 %s: {sum}. But 1 %s is 1000 %s, not 100." % (
            "litre" if liquid else "kg", unit, "litre" if liquid else "kg", unit), show),
        ("%d %s" % (total + 1000, unit), "Check it: %d − %d × %d = 1000, so it is 1000 %s more than %d of %d %s." % (total + 1000, one, n, unit, n, one, unit)),
    ]
    hints = [
        "Change one %s into %s first." % (item.split(" of ")[0][:-1] if item.split(" of ")[0].endswith("s") else item, "millilitres" if liquid else "grams"),
        "%d %s %d %s = %d %s. Then multiply by %d." % (big, bu, sm, su, one, unit, n),
        "A similar one: 3 bags of 2 kg 500 g = 3 × 2500 = 7500 g.",
    ]
    steps = [
        "One: %d %s %d %s = %d + %d = %d %s." % (big, bu, sm, su, big * 1000, sm, one, unit),
        "All %d: %d × %d = %d %s." % (n, one, n, total, unit),
    ]
    beats = [
        beat("There are %d %s, and each is %d %s %d %s. We want the total in %s." % (n, item, big, WORD[bu], sm, WORD[su], WORD[su]),
             W("g", g, tone="given", label=True)),
        beat("Each amount mixes two units. What is a good first step?",
             ask=choose("change one into %s" % WORD[su], ["add %d and %d" % (big, sm), "multiply %d by %d" % (sm, n)],
                        "Change one of them into %s first. Then everything is in one unit." % WORD[su])),
        beat("1 %s is 1000 %s. So %d %s is %d %s." % (ONE[bu], WORD[su], big, WORD[bu] if big > 1 else ONE[bu], big * 1000, WORD[su]),
             W("f", "1 %s = 1000 %s" % ("litre" if liquid else "kg", su), label=True), W("a", "%d × 1000 = %d" % (big, big * 1000))),
        beat("Now add on the %d. One of them is %d %s. Careful: that is only one, and there are %d." % (sm, one, WORD[su], n),
             W("b", "%d + %d = %d" % (big * 1000, sm, one))),
        beat("So we need %d times %d. Let's do it in two easy parts: %d times %d is %d, and %d times %d is %d." % (
            one, n, big * 1000, n, big * 1000 * n, sm, n, sm * n),
             W("p1", "%d × %d = %d" % (big * 1000, n, big * 1000 * n)), W("p2", "%d × %d = %d" % (sm, n, sm * n))),
        beat("Put the two parts together. %d plus %d makes %d." % (big * 1000 * n, sm * n, total),
             W("s", "%d + %d = %d" % (big * 1000 * n, sm * n, total)), W("ans", ans, tone="answer", label=True), MARK("ans", ans)),
        beat("The plan to remember: change everything into the small unit first, then multiply."),
    ]
    return Q("equal-groups", level, q, (ans, "Yes! One is %d %s, and %d × %d = %d." % (one, unit, one, n, total)),
             wrong, hints, steps, beats, board="bar")


# ── U7: take away the container, then share ──────────────────────────────────

def u7(rng, level, i):
    box = pick(("u7b", i), [("An empty basket", "mangoes"), ("An empty tin", "bars of soap"), ("An empty box", "books"), ("An empty crate", "melons")])
    cont, things = box
    e = rng.choice([250, 300, 400, 450, 500, 600, 750])
    n = rng.randint(4, 12)
    each = rng.choice([150, 200, 250, 300, 350, 400, 450, 500, 600])
    full = e + n * each
    kg, g = divmod(full, 1000)
    need(kg >= 1 and g > 0)
    # Second way: rebuild the full weight from the answer.
    assert (kg * 1000 + g - e) // n == each and (kg * 1000 + g - e) % n == 0
    q = "%s weighs %d g. When %d %s of equal weight are put in it, it weighs %d kg %d g. What is the weight of one of the %s, in grams?" % (
        cont, e, n, things, kg, g, things)
    ans = "%d g" % each
    show = lambda w: "%s g" % fmt(w)  # noqa: E731

    def check_each(w):
        return ("%d g" % w, "Check it: %d × %d = %d g, but the %s alone weigh %d g." % (w, n, w * n, things, full - e))
    wrong = [
        wslip("%d ÷ %d" % (full, n), "That shares out the %s as well: {sum}. Take its %d g away first." % (cont.split()[-1], e), show)
        or check_each(each + 100),
        slip("%d − %d" % (full, e), "That is all %d %s together: {sum}. Share it among %d." % (n, things, n), show),
        wslip("(%d + %d − %d) ÷ %d" % (kg * 100, g, e, n), "That takes 1 kg as 100 g: {sum}. But 1 kg is 1000 g, not 100 g.", show)
        or ("%d g" % e, "%d g is the weight of the empty %s, not of one of the %s." % (e, cont.split()[-1], things)),
        check_each(each * 2),
    ]
    hints = [
        "Change the full weight into grams first.",
        "Take away the %s's %d g. What is left is the %s alone." % (cont.split()[-1], e, things),
        "A similar one: box 200 g, with 4 equal books 1 kg 400 g: (1400 − 200) ÷ 4 = 300 g each.",
    ]
    steps = [
        "%d kg %d g = %d g." % (kg, g, full),
        "%s alone: %d − %d = %d g." % (things.capitalize(), full, e, full - e),
        "One: %d ÷ %d = %d g." % (full - e, n, each),
    ]
    beats = [
        beat("%s weighs %d grams. With %d equal %s in it, it weighs %d kilograms %d grams. What does one weigh?" % (cont, e, n, things, kg, g),
             W("g", "%s %d g. With %d %s: %d kg %d g." % (cont.split()[-1].capitalize(), e, n, things.split()[-1] if " of " in things else things, kg, g), tone="given", label=True),
             W("g2", "1 = ? g", label=True)),
        beat("First make it all grams. %d kilograms is %d grams, and %d more makes %d grams." % (kg, kg * 1000, g, full),
             W("f", "1 kg = 1000 g", label=True), W("a", "%d + %d = %d" % (kg * 1000, g, full))),
        beat("Is %d grams the weight of the %s?" % (full, things),
             ask=choose("no, the %s is in it" % cont.split()[-1], ["yes", "no, add the %s" % cont.split()[-1]],
                        "The %d grams include the %s itself. Take it away first." % (full, cont.split()[-1]))),
        beat("Take the %s away. %d minus %d is %d grams. That is the %d %s alone." % (cont.split()[-1], full, e, full - e, n, things),
             W("b", "%d − %d = %d" % (full, e, full - e))),
        beat("Now share %d among %d. %d divided by %d is %d." % (full - e, n, full - e, n, each),
             W("c", "%d ÷ %d = %d" % (full - e, n, each)), W("ans", ans, tone="answer", label=True), MARK("ans", ans)),
        beat("Check: %d times %d is %d, and the %s's %d makes %d. It fits." % (n, each, n * each, cont.split()[-1], e, full),
             W("k", "%d × %d = %d" % (n, each, n * each)), W("k2", "%d + %d = %d" % (n * each, e, full))),
        beat("When something is weighed in a container, take the container away first."),
    ]
    return Q("container-then-share", level, q, (ans, "Yes! (%d − %d) ÷ %d = %d g." % (full, e, n, each)), wrong, hints, steps, beats, board="ladder")


# ── U8: stacks and piles ─────────────────────────────────────────────────────

def u8(rng, level, i):
    per = rng.choice([100, 200, 250, 500])
    thick = rng.choice([1, 2, 4, 5])      # cm for `per` sheets
    need(per % thick == 0)
    per_cm = per // thick
    stack_cm = F(rng.randint(101, 180) * 10 + rng.choice([0, 5]), 10)   # like 122.5 cm
    need((stack_cm * per_cm).denominator == 1)
    sheets = int(stack_cm * per_cm)
    m = int(stack_cm) // 100
    rest = stack_cm - 100 * m
    need(m == 1 and rest > 0)
    # Second way: compare with the given pile directly.
    assert F(sheets, per) * thick == stack_cm
    q = "A pack of %d sheets of paper is %d cm thick. A stack of the same paper is %d m %s cm thick. How many sheets are in the stack?" % (
        per, thick, m, fmt(rest))
    def check_cm(w):
        return (str(w), "Check it: %d ÷ %d = %s cm, but the stack is %s cm." % (w, per_cm, fmt(F(w, per_cm)), fmt(stack_cm)))
    wrong = [
        wslip("%s × %d" % (fmt(stack_cm / 10), per_cm), "That takes %d m %s cm as %s cm: {sum}. But %d m %s cm is %s cm." % (
            m, fmt(rest), fmt(stack_cm / 10), m, fmt(rest), fmt(stack_cm))) or check_cm(sheets + per_cm),
        wslip("%s × %d" % (fmt(rest), per_cm), "That leaves out the %d metre: {sum}. Remember, 1 m is 100 cm." % m) or check_cm(sheets - per_cm),
        wslip("%s × %d" % (fmt(stack_cm), per), "That uses %d sheets for each centimetre: {sum}. But %d sheets fill %d cm, so 1 cm holds %d sheets, not %d." % (
            per, per, thick, per_cm, per)) or check_cm(sheets * 2),
        check_cm(sheets + per_cm),
    ]
    hints = [
        "How many sheets make 1 cm?",
        "Change the stack into centimetres: 1 m = 100 cm.",
        "A similar one: 200 sheets are 2 cm thick, so 100 sheets make each centimetre; a 50 cm stack has 5000 sheets.",
    ]
    steps = [
        "1 cm holds %d ÷ %d = %d sheets." % (per, thick, per_cm),
        "The stack is 100 + %s = %s cm." % (fmt(rest), fmt(stack_cm)),
        "Sheets: %s × %d = %d." % (fmt(stack_cm), per_cm, sheets),
    ]
    beats = [
        beat("%d sheets make a pile %d centimetres thick. The big stack is %d metre %s centimetres thick. How many sheets?" % (per, thick, m, fmt(rest)),
             W("g", "%d sheets = %d cm thick" % (per, thick), tone="given", label=True), W("g2", "Stack: %d m %s cm. How many sheets?" % (m, fmt(rest)), label=True)),
        beat("First, make the stack all centimetres. 1 metre is 100 centimetres, so the stack is 100 plus %s, which is %s centimetres." % (fmt(rest), fmt(stack_cm)),
             W("f", "1 m = 100 cm", label=True), W("a", "100 + %s = %s" % (fmt(rest), fmt(stack_cm)))),
        beat("Now, %d sheets fill %d centimetres. So how many sheets fit in just 1 centimetre?" % (per, thick),
             ask=choose(str(per_cm), [str(per), str(per * thick)] if per * thick != per else [str(per + 10), str(per * 2)],
                        "Share the %d sheets over %d centimetres: %d divided by %d." % (per, thick, per, thick))),
        beat("%d divided by %d is %d. So every centimetre holds %d sheets." % (per, thick, per_cm, per_cm),
             W("b", "%d ÷ %d = %d" % (per, thick, per_cm))),
        beat("The stack is %s centimetres thick, so we need %s times %d. That is %d." % (fmt(stack_cm), fmt(stack_cm), per_cm, sheets),
             W("c", "%s × %d = %d" % (fmt(stack_cm), per_cm, sheets))),
        beat("So there are %d sheets in the stack." % sheets, W("ans", "%d sheets" % sheets, tone="answer", label=True), MARK("ans", str(sheets))),
        beat("The plan: find how many fit in 1 centimetre, then multiply by the number of centimetres."),
    ]
    return Q("stack-of-sheets", level, q, (str(sheets), "Yes! %d sheets a centimetre, and %s × %d = %d." % (per_cm, fmt(stack_cm), per_cm, sheets)),
             wrong, hints, steps, beats, board="ladder")


PLAN = [
    (u1, ["Easy", "Medium", "Medium", "Hard", "Medium", "Hard", "Hard", "Medium"]),
    (u2, ["Medium", "Hard", "Medium", "Hard", "Easy", "Medium"]),
    (u3, ["Medium", "Hard", "Medium", "Hard", "Medium"]),
    (u4, ["Medium", "Hard", "Easy", "Hard", "Medium", "Hard"]),
    (u5, ["Medium", "Hard", "Medium", "Hard", "Hard"]),
    (u6, ["Medium", "Medium", "Hard", "Medium"]),
    (u7, ["Hard", "Medium", "Hard", "Medium"]),
    (u8, ["Hard", "Hard", "Medium"]),
]
