"""Grade 4 Factors & Multiples: new exam-style questions (writer A, Release 4.1).

Question types, modelled on the kinds the real papers ask (not their text or numbers):
  hcf_primes      HCF of two numbers, by prime factors
  lcm_primes      LCM of two numbers, by prime factors
  lcm_hcf_combo   LCM minus / plus / divided by the HCF of two numbers
  hcf_story       greatest equal length / group (ribbons, rods, packing)
  lcm_story       together again (bells, lights, buses): after how many minutes
  digit9_pair     a missing digit written twice, divisible by 9
  digit11_pair    a missing digit written twice, divisible by 11
  which_div       which number is divisible by 6 / 9 / 12 / 18 / 4 / 8 (digit tests)
  count_multiples how many numbers from A to B does k divide
  count_factors   how many factors a number has (factor pairs)
  hcf_lcm_other   HCF x LCM = product of the two numbers: find the other number
  greatest_common greatest 3-digit (or 4-digit) number both a and b divide
"""
from lib import (
    similar, token_targets, ANS, ANSM, ASK, B, CIRC, F, FIG, GIVEN, GROUP, LB, Q, STRIKE, UL, W, digit_sum, digits, factor_pairs, factors, gcd,
    lcm, lcm_primes, pf, pick, plain, prod, say_list, say_times, shared_primes, slip, times,
)

TOPIC = "gr4_factors"

COUNT = {1: "once", 2: "twice", 3: "three times", 4: "four times", 5: "five times", 6: "six times"}


def _hcf_opt(a, b, lead, tail, show=None):
    """A wrong option that is the HCF of a and b, its note writing the sum that gives it."""
    h = gcd(a, b)
    sh = shared_primes(a, b)
    if len(sh) >= 2:
        return slip(times(sh), lead + ", the primes both numbers share multiplied: {sum}. " + tail, show)
    return slip("%d ÷ %d" % (a, a // h), lead + ": {sum} and %d ÷ %d = %d, so it divides both. " % (b, b // h, h) + tail, show)


def _left_out(a, b):
    """'one of the shared 2s' or 'the shared 2': the smallest shared prime of a and b."""
    sh = shared_primes(a, b)
    p = sh[0]
    return ("one of the shared %ds" % p) if sh.count(p) > 1 else ("the shared %d" % p)


def _lcm_opt(a, b, lead, tail, show=None):
    """A wrong option that is the LCM of a and b, its note writing the primes that give it."""
    return slip(times(lcm_primes(a, b)), lead + ", each prime the most times it is in either number: {sum}. " + tail, show)


def _split_say(n):
    """How a prime factorisation is found, said aloud."""
    ps = pf(n)
    bits = []
    for p in sorted(set(ps)):
        bits.append("%d %s" % (p, COUNT[ps.count(p)]))
    return "Keep pulling out the smallest prime that fits: %s. So %d is %s." % (say_list(bits), n, say_times(ps))


def _only(a, b):
    fa = pf(a)
    for p in shared_primes(a, b):
        fa.remove(p)
    return fa


def _venn_text(ps):
    return times(ps) if ps else "none"


def hcf_lesson(key, a, b, finish=None):
    """Beats that find the HCF of a and b by primes. finish: beats after the HCF line (else the answer)."""
    h = gcd(a, b)
    sh = shared_primes(a, b)
    beats = [
        B("Find the H C F of %d and %d: the highest common factor. That is the biggest number that divides both exactly." % (a, b),
          GIVEN("q", "HCF of %d and %d = ?" % (a, b))),
        B("To find it, we split each number into prime factors, its building blocks.",
          FIG("ta", {"kind": "factorTree", "number": a, "highlight": ["primes"]})),
        B("Take %d. %s" % (a, _split_say(a)), W("la", "%d = %s" % (a, times(pf(a))))),
        B("Take %d. %s" % (b, _split_say(b)),
          FIG("tb", {"kind": "factorTree", "number": b, "highlight": ["primes"]}), W("lb", "%d = %s" % (b, times(pf(b))))),
        ASK(key, "The H C F is built only from the primes that both numbers have. Which of these is exactly what %d and %d share?" % (a, b),
            times(sh), _others(times(sh), [times(sorted(pf(a) + _only(b, a))), times(sorted(set(sh))), times(sh[:-1]), times(pf(a))]),
            "Look for the primes that sit on both lines. A prime that only one number has cannot divide the other one, so it stays out."),
    ]
    venn = {"kind": "venn", "leftTitle": "Primes of %d" % a, "rightTitle": "Primes of %d" % b,
            "left": _venn_text(_only(a, b)), "both": times(sh), "right": _venn_text(_only(b, a)),
            "highlight": ["both"], "note": "The middle holds the primes both numbers share."}
    if len(sh) == 1:
        beats.append(B("Only %d sits on both lines. So the H C F is %d." % (sh[0], h), FIG("v", venn)))
    else:
        beats.append(B("The middle of the picture shows what they share. Multiply those together: %s is %d." % (say_times(sh), h),
                       FIG("v", venn), W("m", "%s = %d" % (times(sh), h))))
    if finish is None:
        beats[-1]["board"] += [ANS("ans", "HCF = %d" % h), CIRC("ans", "HCF = %d" % h)]
        beats.append(B("Let's check. %d divided by %d is %d, and %d divided by %d is %d, with nothing left over." % (a, h, a // h, b, h, b // h),
                       W("c1", "%d ÷ %d = %d" % (a, h, a // h)), W("c2", "%d ÷ %d = %d" % (b, h, b // h))))
        beats.append(B("So for an H C F: break both numbers into primes, keep only the primes they share, and multiply those."))
    else:
        beats[-1]["board"].append(LB("h", "HCF = %d" % h))
        beats += finish
    return beats


def lcm_lesson_tail(a, b, l):
    """Beats: the LCM from the primes already on the board (lines la, lb)."""
    lp = lcm_primes(a, b)
    return [
        B("Now the L C M. Both %d and %d must fit inside it. So each prime goes in the most times it appears in either number. Multiplied together, that is %d." % (a, b, l),
          W("n", "%s = %d" % (times(lp), l)), LB("l", "LCM = %d" % l)),
        B("A quick check. %d divided by %d is %d, and %d divided by %d is %d. Both are exact." % (l, a, l // a, l, b, l // b),
          W("c1", "%d ÷ %d = %d" % (l, a, l // a)), W("c2", "%d ÷ %d = %d" % (l, b, l // b))),
    ]


# ── hcf_primes ──────────────────────────────────────────────────────────────

def hcf_primes(a, b, diff):
    h = gcd(a, b)
    # A second way: the largest number that divides both, by trying every candidate.
    assert max(d for d in range(1, min(a, b) + 1) if a % d == 0 and b % d == 0) == h
    sh = shared_primes(a, b)
    assert prod(sh) == h and len(sh) >= 2
    l = lcm(a, b)
    p0 = pf(h)[0]
    small = h // p0
    key = "hcf%d_%d" % (a, b)
    extra = pf(a // h)[0]
    assert a // h > 1 and b % (h * extra)
    wrong = [
        _lcm_opt(a, b, "That is the LCM", "The HCF is the biggest number that divides both."),
        slip("%d ÷ %d" % (h, p0), "That leaves out %s: {sum}. It divides both numbers, but %d × %d = %d divides both too." % (_left_out(a, b), small, p0, h)),
        slip("%d × %d" % (h, extra), "That takes the shared primes, which make %d, and one more %d that only %d has: {sum}. But %d does not divide %d. "
             "Keep only the primes both numbers share." % (h, extra, a, h * extra, b)),
    ]
    text = pick(key, ["What is the HCF of %d and %d?" % (a, b), "Find the highest common factor (HCF) of %d and %d." % (a, b)])
    hints = [
        "The HCF is the biggest number that divides both numbers with nothing left over.",
        "Write each number as a product of primes, then keep only the primes that both numbers have.",
        similar([h], "A similar one: 12 = 2 × 2 × 3 and 18 = 2 × 3 × 3 share 2 × 3, so the HCF of 12 and 18 is 6.",
                "A similar one: 20 = 2 × 2 × 5 and 30 = 2 × 3 × 5 share 2 × 5, so the HCF of 20 and 30 is 10."),
    ]
    steps = [
        ("Write each number as a product of primes: %d = %s and %d = %s." % (a, times(pf(a)), b, times(pf(b))), ""),
        ("The primes both numbers share are %s." % times(sh), ""),
        ("Multiply them: %s = %d. So the HCF of %d and %d is %d." % (times(sh), h, a, b, h), "%s = %d" % (times(sh).replace("×", "\\times"), h)),
    ]
    return Q("hcf_primes", diff, text, h, wrong, "Yes! %d divides both %d and %d, and no bigger number does." % (h, a, b),
             hints, steps, hcf_lesson(key, a, b))


# ── lcm_primes ──────────────────────────────────────────────────────────────

def lcm_primes_q(a, b, diff):
    l = lcm(a, b)
    assert min(m for m in range(max(a, b), a * b + 1, max(a, b)) if m % a == 0 and m % b == 0) == l
    h = gcd(a, b)
    key = "lcm%d_%d" % (a, b)
    lp = lcm_primes(a, b)
    wrong = [
        slip("%d × %d" % (a, b), "That multiplies the two numbers: {sum}. It is a common multiple, but not the lowest one, because %d and %d share a factor." % (a, b)),
        _hcf_opt(a, b, "That is the HCF", "The LCM is the smallest number both divide."),
        slip("%d × 2" % l, "That is a common multiple, but not the lowest: {sum}, and %d is a smaller one." % l),
    ]
    text = pick(key, ["What is the LCM of %d and %d?" % (a, b), "Find the lowest common multiple (LCM) of %d and %d." % (a, b)])
    hints = [
        "The LCM is the smallest number that both numbers divide exactly.",
        "Write both numbers as products of primes. Take each prime the most times it appears in either number.",
        "A similar one: 8 = 2 × 2 × 2 and 12 = 2 × 2 × 3, so the LCM is 2 × 2 × 2 × 3 = 24.",
    ]
    steps = [
        ("Write each number as a product of primes: %d = %s and %d = %s." % (a, times(pf(a)), b, times(pf(b))), ""),
        ("Take each prime the most times it appears in either number: %s." % times(lp), ""),
        ("Multiply: %s = %d. So the LCM of %d and %d is %d." % (times(lp), l, a, b, l), ""),
    ]
    beats = [
        B("We need the L C M of %d and %d: the lowest common multiple. That is the smallest number both of them divide." % (a, b),
          GIVEN("q", "LCM of %d and %d = ?" % (a, b))),
        B("Start by breaking each number into prime factors, its building blocks.",
          FIG("ta", {"kind": "factorTree", "number": a, "highlight": ["primes"]})),
        B("Take %d. %s" % (a, _split_say(a)), W("la", "%d = %s" % (a, times(pf(a))))),
        B("Take %d. %s" % (b, _split_say(b)), W("lb", "%d = %s" % (b, times(pf(b))))),
        ASK(key, "Both numbers must fit inside the L C M. So how many times does each prime go in?",
            "the most times it is in either", ["once only", "every time, from both lines"],
            "If we took every prime from both lines, we would count the shared ones twice and get a bigger common multiple. Each prime goes in the most times it appears in one number."),
        B("So each prime goes in the most times it appears in either number. Multiplied together, that is %d." % l,
          W("n", "%s = %d" % (times(lp), l)), ANS("ans", "LCM = %d" % l), CIRC("ans", "LCM = %d" % l)),
        B("A quick check. %d divided by %d is %d, and %d divided by %d is %d. Both are exact." % (l, a, l // a, l, b, l // b),
          W("c1", "%d ÷ %d = %d" % (l, a, l // a)), W("c2", "%d ÷ %d = %d" % (l, b, l // b))),
        B("The trap is just multiplying the two numbers. That gives %d, which is a common multiple, but not the lowest." % (a * b),
          W("t", "%d × %d = %d" % (a, b, a * b))),
    ]
    return Q("lcm_primes", diff, text, l, wrong, "Yes! %d is the smallest number that both %d and %d divide." % (l, a, b),
             hints, steps, beats)


# ── lcm_hcf_combo ───────────────────────────────────────────────────────────

def lcm_hcf_combo(a, b, how, diff):
    h, l = gcd(a, b), lcm(a, b)
    assert h * l == a * b
    key = "combo%s%d_%d" % (how, a, b)
    if how == "minus":
        ans, sym, word, text = l - h, "−", "difference", "What is the difference between the LCM and the HCF of %d and %d?" % (a, b)
        wrong = [slip("%d + %d" % (l, h), "That adds the LCM and the HCF: {sum}. Difference means subtract."),
                 _lcm_opt(a, b, "That is the LCM alone", "One more step: subtract the HCF, %d." % h),
                 slip("%d − %d" % (b, a), "That is the difference of the two numbers: {sum}. We need the difference of their LCM and HCF.")]
    elif how == "plus":
        ans, sym, word, text = l + h, "+", "sum", "What is the sum of the LCM and the HCF of %d and %d?" % (a, b)
        wrong = [slip("%d − %d" % (l, h), "That takes the HCF away from the LCM: {sum}. Sum means add."),
                 _lcm_opt(a, b, "That is the LCM alone", "One more step: add the HCF, %d." % h),
                 slip("%d × %d + %d" % (a, b, h), "That uses %d × %d in place of the LCM: {sum}. The two numbers share a factor, so the LCM is smaller." % (a, b))]
    else:
        ans, sym, word, text = l // h, "÷", "quotient", "The LCM of %d and %d is divided by their HCF. What is the answer?" % (a, b)
        wrong = [_lcm_opt(a, b, "That is the LCM before dividing", "One more step: divide it by the HCF, %d." % h),
                 slip("%d − %d" % (l, h), "That takes the HCF away from the LCM: {sum}. The question asks us to divide."),
                 _hcf_opt(a, b, "That is the HCF", "The question asks for the LCM divided by the HCF.")]
    # A second way: through the product rule, LCM = a × b ÷ HCF.
    l2 = a * b // h
    assert {"minus": l2 - h, "plus": l2 + h, "divide": l2 // h}[how] == ans
    hints = [
        "Two jobs first: find the HCF of the two numbers, then find their LCM.",
        "Write both numbers as products of primes. Shared primes give the HCF; each prime the most times gives the LCM.",
        "A similar one: for 6 and 9 the HCF is 3 and the LCM is 18, so the LCM minus the HCF is 15.",
    ]
    steps = [
        ("%d = %s and %d = %s." % (a, times(pf(a)), b, times(pf(b))), ""),
        ("HCF = %s = %d, and LCM = %s = %d." % (times(shared_primes(a, b)), h, times(lcm_primes(a, b)), l), ""),
        ("So the %s is %d %s %d = %d." % (word, l, sym, h, ans), "%d %s %d = %d" % (l, {"−": "-", "+": "+", "÷": "\\div"}[sym], h, ans)),
    ]
    ask_others = {"minus": ["%d + %d" % (l, h), "%d − %d" % (b, a)], "plus": ["%d − %d" % (l, h), "%d + %d" % (a, b)],
                  "divide": ["%d × %d" % (l, h), "%d − %d" % (l, h)]}[how]
    finish = lcm_lesson_tail(a, b, l) + [
        ASK(key, "We have the H C F, %d, and the L C M, %d. What do we work out to finish?" % (h, l), "%d %s %d" % (l, sym, h), ask_others,
            "Read the question again. It is the L C M and the H C F that we combine, in the way the question says."),
        B("%d %s %d is %d. That is our answer." % (l, {"−": "minus", "+": "plus", "÷": "divided by"}[sym], h, ans),
          ANSM("ans", "%d %s %d = %d" % (l, sym, h, ans)), CIRC("ans", str(ans))),
        B("Do finish the last step. The L C M on its own is not the answer."),
    ]
    beats = hcf_lesson(key, a, b, finish)
    beats[0] = B("We need the %s of the L C M and the H C F of %d and %d. Three jobs: find the H C F, find the L C M, then combine them." % (word, a, b),
                 GIVEN("q", "LCM %s HCF of %d and %d = ?" % (sym, a, b)))
    return Q("lcm_hcf_combo", diff, text, ans, wrong, "Yes! HCF = %d and LCM = %d, so the answer is %d." % (h, l, ans), hints, steps, beats)


# ── hcf_story ───────────────────────────────────────────────────────────────

HCF_STORIES = [
    ("Two ribbons are %d cm and %d cm long. Meena cuts both into pieces of the same length, as long as possible, with nothing left over. How long is each piece?",
     "Ribbons: %d cm and %d cm. Equal pieces, none left.", "Greatest length of each piece = ?", "cm", "centimetres"),
    ("A shopkeeper has %d pencils and %d erasers. He packs them into gift packs, each pack with the same number of pencils and the same number of erasers, and nothing left over. What is the greatest number of packs he can make?",
     "%d pencils, %d erasers. Equal packs, none left.", "Greatest number of packs = ?", "", ""),
    ("Two iron rods are %d m and %d m long. They are cut into pieces that are all the same length, with no rod left over. What is the greatest possible length of each piece?",
     "Rods: %d m and %d m. Equal pieces, none left.", "Greatest length of each piece = ?", "m", "metres"),
    ("A school has %d boys and %d girls. They stand in rows, all rows the same size, each row only boys or only girls. What is the greatest number of children in each row?",
     "%d boys, %d girls. Rows of the same size.", "Greatest row size = ?", "", ""),
    ("A farmer has %d kg of rice and %d kg of wheat. He fills bags that all hold the same weight, with no grain left over. What is the greatest weight each bag can hold?",
     "Rice %d kg, wheat %d kg. Equal bags, none left.", "Greatest weight in each bag = ?", "kg", "kilograms"),
]


def hcf_story(a, b, story, diff):
    text_t, g1, g2, unit, unit_word = HCF_STORIES[story]
    h = gcd(a, b)
    assert max(d for d in factors(a) if b % d == 0) == h
    u = (" " + unit) if unit else ""
    key = "hs%d_%d_%d" % (story, a, b)
    l = lcm(a, b)
    sm = h // pf(h)[0]
    show = lambda v: "%s%s" % (plain(v), u)
    wrong = [
        slip("%d ÷ %d" % (h, pf(h)[0]), "That leaves out %s: {sum}. It divides both, but a bigger number does too. The question asks for the greatest." % _left_out(a, b), show),
        _lcm_opt(a, b, "That is the LCM, a number both divide", "Here we need a number that divides both: the HCF.", show),
        _third_hcf(a, b, h, u),
    ]
    hints = [
        "The answer must divide both amounts exactly. Which kind of number is that: a common factor or a common multiple?",
        "We want the greatest number that divides both amounts: the HCF.",
        similar([h], "A similar one: 12 m and 18 m of rope cut into equal pieces, as long as possible, gives pieces of 6 m, the HCF of 12 and 18.",
                "A similar one: 20 m and 30 m of rope cut into equal pieces, as long as possible, gives pieces of 10 m, the HCF of 20 and 30."),
    ]
    steps = [
        ("The size must divide both %d and %d exactly, and be as big as possible. That is the HCF." % (a, b), ""),
        ("%d = %s and %d = %s. They share %s = %d." % (a, times(pf(a)), b, times(pf(b)), times(shared_primes(a, b)), h), ""),
        ("So the answer is %d%s." % (h, u), ""),
    ]
    sh = shared_primes(a, b)
    ans_text = "%d%s" % (h, (" " + unit_word) if unit_word else "")
    beats = [
        B(pick(key, ["Here is our story. Read it with me.", "Let's read the story first."]), GIVEN("q", g1 % (a, b)), LB("q2", g2)),
        ASK(key, "The size must divide %d exactly, and %d exactly, and be as big as possible. So which number are we looking for?" % (a, b),
            "The HCF of %d and %d" % (a, b), ["The LCM of %d and %d" % (a, b), "%d − %d" % (b, a)],
            "A number that divides both amounts exactly is a common factor. The greatest one is the highest common factor."),
        B("So we want the H C F. Split each number into primes. %s" % _split_say(a), W("la", "%d = %s" % (a, times(pf(a))))),
        B(_split_say(b), W("lb", "%d = %s" % (b, times(pf(b))))),
        B("Now keep only the primes that both lines have." if len(sh) > 1 else "Only one prime sits on both lines.",
          *([GROUP("la", token_targets("%d = %s" % (a, times(pf(a))), _in_order(pf(a), sh)), "shared")] if 2 <= len(sh) <= 4 else [])),
    ]
    if len(sh) > 1:
        beats.append(B("Multiply them: %s is %d. So the H C F is %d." % (say_times(sh), h, h), W("m", "%s = %d" % (times(sh), h)), LB("h", "HCF = %d" % h)))
    else:
        beats.append(B("So the H C F is %d." % h, LB("h", "HCF = %d" % h)))
    beats += [
        B("Check: %d divided by %d is %d, and %d divided by %d is %d. Nothing is left over." % (a, h, a // h, b, h, b // h),
          W("c1", "%d ÷ %d = %d" % (a, h, a // h)), W("c2", "%d ÷ %d = %d" % (b, h, b // h))),
        B("So the answer is %s." % ans_text, ANS("ans", ans_text), CIRC("ans", ans_text)),
        B("Watch the trap: %d divides both too, but it is not the greatest. Greatest and divides both: that is the H C F." % sm,
          W("t1", "%d ÷ %d = %d" % (a, sm, a // sm))),
    ]
    return Q("hcf_story", diff, text_t % (a, b), "%d%s" % (h, u), wrong, "Yes! %d is the highest common factor of %d and %d." % (h, a, b),
             hints, steps, beats)


def _third_hcf(a, b, h, u):
    d = b - a
    if d != h and (a % d or b % d):
        left = a if a % d else b
        return slip("%d − %d" % (b, a), "That is the difference of the two amounts: {sum}. It does not divide %d exactly, so some would be left over." % left,
                    lambda v: "%s%s" % (plain(v), u))
    x = 2 * h
    left = a if a % x else b
    assert left % x
    q = left // x
    if q == 1:
        told = "%d − %d = %d is left over" % (left, x, left - x)
    else:
        told = "%d × %d = %d, and %d − %d = %d is left over" % (x, q, x * q, left, x * q, left - x * q)
    return ("%d%s" % (x, u), "Check it: %s, so %d does not divide %d exactly." % (told, x, left))


def _in_order(line_primes, sh):
    """The shared primes, in the order they sit on the line (line_primes is sorted, so sh sorted)."""
    return sorted(sh)


def _others(right, cands):
    out = []
    for c in cands:
        if c and c != right and c not in out:
            out.append(c)
    assert len(out) >= 2, (right, cands)
    return out[:2]


# ── lcm_story ───────────────────────────────────────────────────────────────

LCM_STORIES = [
    ("Two bells ring together. After that, one rings every %d minutes and the other every %d minutes. After how many minutes will they next ring together?",
     "Bells ring every %d and %d minutes.", "Together again after = ?", "minutes"),
    ("At a crossing, one light blinks every %d seconds and another every %d seconds. They blink together now. After how many seconds will they next blink together?",
     "Lights blink every %d and %d seconds.", "Together again after = ?", "seconds"),
    ("Riya can pack her marbles in bags of %d or in bags of %d, with none left over either way. What is the smallest number of marbles she can have?",
     "Bags of %d or of %d, none left over.", "Smallest number of marbles = ?", "marbles"),
    ("Two buses leave a depot together. One comes back every %d minutes and the other every %d minutes. After how many minutes are they at the depot together again?",
     "Buses return every %d and %d minutes.", "Together again after = ?", "minutes"),
]


def lcm_story(a, b, story, diff):
    text_t, g1, g2, unit = LCM_STORIES[story]
    l = lcm(a, b)
    assert min(m for m in range(b, a * b + 1, b) if m % a == 0) == l
    key = "ls%d_%d_%d" % (story, a, b)
    h = gcd(a, b)
    wrong = [
        slip("%d × %d" % (a, b), "That multiplies the two: {sum}. It is a common multiple, but not the first one. The numbers share a factor, so they meet sooner."),
        slip("%d + %d" % (a, b), "That adds the two: {sum}. It is in neither times table."),
        _hcf_opt(a, b, "That is the HCF", "We want the first number in both times tables: the LCM."),
    ]
    assert (a + b) % a and (a + b) % b
    ma = [a * i for i in range(1, l // a + 1)]
    mb = [b * i for i in range(1, l // b + 1)]
    hints = [
        "Each one repeats at the multiples of its own number. When are both at a multiple at the same time?",
        "Find the smallest number that is in both times tables: the LCM.",
        "A similar one: things that repeat every 4 and every 6 minutes meet again after 12 minutes, the LCM of 4 and 6.",
    ]
    steps = [
        ("Multiples of %d: %s." % (a, ", ".join(map(str, ma))), ""),
        ("Multiples of %d: %s." % (b, ", ".join(map(str, mb))), ""),
        ("The first number in both lists is %d, the LCM. So the answer is %d %s." % (l, l, unit), ""),
    ]
    beats = [
        B(pick(key, ["Here is our story.", "Let's read the story."]), GIVEN("q", g1 % (a, b)), LB("q2", g2)),
        B("Each one repeats at the multiples of its own number. They meet at a common multiple, and the first time is the lowest one: the L C M."),
        B("List the multiples of both numbers, in order.",
          LB("la", "Multiples of %d: %s" % (a, ", ".join(map(str, ma)))), LB("lb", "Multiples of %d: %s" % (b, ", ".join(map(str, mb))))),
        ASK(key, "What is the first number in both lists?", l, [x for x in (a * b, a + b) if x != l][:2],
            "Run a finger along both lists. %d is in both, and nothing before it is." % l),
        B("%d is the first number in both lists. So the L C M is %d." % (l, l), CIRC("la", str(l)), CIRC("lb", str(l)), LB("l", "LCM = %d" % l)),
        B("Check: %d divided by %d is %d, and %d divided by %d is %d." % (l, a, l // a, l, b, l // b),
          W("c1", "%d ÷ %d = %d" % (l, a, l // a)), W("c2", "%d ÷ %d = %d" % (l, b, l // b))),
        B("So the answer is %d %s." % (l, unit), ANS("ans", "%d %s" % (l, unit)), CIRC("ans", "%d %s" % (l, unit))),
    ]
    return Q("lcm_story", diff, text_t % (a, b), str(l), wrong, "Yes! %d is the first number that both %d and %d divide." % (l, a, b),
             hints, steps, beats)


# ── digit9_pair ─────────────────────────────────────────────────────────────

def digit9_pair(pattern, diff):
    """pattern like '7★5★' : two stars, the same digit. Exactly one digit makes it divisible by 9."""
    shown = pattern
    known = [int(c) for c in pattern if c.isdigit()]
    s = sum(known)
    good = [d for d in range(10) if (s + 2 * d) % 9 == 0]
    assert len(good) == 1, (pattern, good)
    d = good[0]
    n = int(pattern.replace("★", str(d)))
    assert n % 9 == 0  # second way: divide the whole number
    target = s + 2 * d
    key = "d9" + pattern
    # Slips: forgetting the star is written twice (one star only makes the digit sum work).
    once = [x for x in range(10) if (s + x) % 9 == 0 and x != d]
    wrong_vals = []
    notes = {}
    def with_(x):
        return " + ".join(c if c.isdigit() else str(x) for c in pattern)

    if once:
        x = once[0]
        assert (s + 2 * x) % 9
        wrong_vals.append(x)
        notes[x] = slip("%d − %d" % (s + x, s), "That counts the star only once: the known digits make %d, and {sum}. But the star is written twice: "
                        "%s = %d, which is not in the 9 times table." % (s, with_(x), s + 2 * x))
    double = 2 * d if 2 * d <= 9 and 2 * d != d else None
    if double is not None and double not in wrong_vals:
        wrong_vals.append(double)
        notes[double] = slip("%d + %d" % (d, d), "That is what the two stars add up to together: {sum}. Share it equally: each star is half of that.")
    for x in range(1, 10):
        if len(wrong_vals) >= 3:
            break
        if x != d and x not in wrong_vals:
            wrong_vals.append(x)
            notes[x] = (str(x), "Check it: with %d in both places the digits add up to %s = %d, which is not in the 9 times table." % (x, with_(x), s + 2 * x))
    wrong = [notes[x] for x in wrong_vals[:3]]
    text = "The number %s is divisible by 9. Both stars stand for the same digit. Which digit is it?" % shown
    hints = [
        "A number is divisible by 9 when its digits add up to a number in the 9 times table.",
        "Add the digits you know. The two stars add the same digit twice.",
        "A similar one: in 4★1★ the known digits make 5, and 5 + 4 + 4 = 13 is not in the table, but 5 + 2 + 2 = 9 is, so the star is 2.",
    ]
    steps = [
        ("The known digits add up to %s = %d." % (" + ".join(map(str, known)), s), ""),
        ("The two stars add %d + %d = %d, giving %d + %d = %d, which is in the 9 times table." % (d, d, 2 * d, s, 2 * d, target), ""),
        ("So the star is %d, and the number is %d." % (d, n), ""),
    ]
    reach = [t for t in range(9, s + 19, 9) if t >= s][:2]
    beats = [
        B("A number with two stars. Both stars are the same digit, and 9 divides the number exactly. Which digit is the star?",
          GIVEN("q", "%s is divisible by 9.  ★ = ?" % shown),
          FIG("f", {"kind": "table", "rows": [list(pattern)], "note": "Both stars are the same digit."})),
        B("The test for 9: add up all the digits. If the total is in the 9 times table, then 9 divides the number."),
        B("The digits we know add up to %d." % s, W("a", "%s = %d" % (" + ".join(map(str, known)), s))),
        B("The two stars are the same digit. So together they add up to double that digit, and a double is always an even number."),
    ]
    needs = [t - s for t in reach]
    ops = [W("t%d" % i, "%d + %d = %d" % (s, t - s, t)) for i, t in enumerate(reach) if t - s > 0]
    even = [x for x in needs if x > 0 and x % 2 == 0 and x <= 18]
    odd = [x for x in needs if x > 0 and x % 2 == 1]
    assert even and even[0] == 2 * d, (pattern, needs)
    beats.append(ASK(key, "The total must land in the 9 times table. Which of these can the two equal stars add up to?",
                     2 * d, [x for x in odd + [2 * d + 1] if x != 2 * d][:2],
                     "Two equal digits always add up to an even number. So pick the even one.", *ops))
    beats.append(B("The two stars add up to %d, and half of %d is %d. So each star is %d." % (2 * d, 2 * d, d, d),
                   W("h", "%d ÷ 2 = %d" % (2 * d, d)), ANS("ans", "★ = %d" % d), CIRC("ans", "★ = %d" % d)))
    beats.append(B("Let's check. The digits add up to %d, which is in the 9 times table. And the number is %d, which is 9 times %d." % (target, n, n // 9),
                   W("c", "%s = %d" % (" + ".join(str(int(c)) if c.isdigit() else str(d) for c in pattern), target)),
                   W("e", "9 × %d = %d" % (n // 9, n))))
    beats.append(B("One trap: %d is what the two stars add up to together. It is not one star. Share it equally between the two." % (2 * d)))
    return Q("digit9_pair", diff, text, str(d), wrong, "Yes! With %d in both places the digits add up to %d, and 9 × %d = %d." % (d, target, n // 9, n),
             hints, steps, beats, answer_check=lambda o, p=pattern: o.isdigit() and int(p.replace("★", o)) % 9 == 0)


# ── digit11_pair ────────────────────────────────────────────────────────────

def digit11_pair(pattern, diff):
    """pattern of 4 or 5 digits with ★ at the even places (2nd and 4th): the same digit."""
    good = [d for d in range(10) if int(pattern.replace("★", str(d))) % 11 == 0]
    assert len(good) == 1, (pattern, good)
    d = good[0]
    n = int(pattern.replace("★", str(d)))
    odd_pos = [int(c) for i, c in enumerate(pattern) if i % 2 == 0]
    assert all(c == "★" for i, c in enumerate(pattern) if i % 2 == 1)
    so = sum(odd_pos)
    # Second way: the alternating-sum rule.
    se = 2 * d
    assert (so - se) % 11 == 0
    key = "d11" + pattern
    equal_case = se == so
    if equal_case:
        why = "%d = %d" % (se, so)
    wrong_vals, notes = [], {}
    if so % 2 == 0 and so // 2 != d:
        wrong_vals.append(so // 2)
        notes[so // 2] = "%d makes the two sums equal, but check: the number must then be divisible by 11, and it is not." % (so // 2)
    for x in ((so + 11) // 2 if (so + 11) % 2 == 0 else None, so % 10, (so - 1) // 2 if so > 1 else None, d + 1, d - 1, d + 2):
        if x is not None and 0 <= x <= 9 and x != d and x not in wrong_vals and len(wrong_vals) < 3:
            wrong_vals.append(x)
            notes.setdefault(x, "With %d the two sums are %d and %d. They are not equal, and not 11 apart." % (x, so, 2 * x))
    wrong = []
    for x in wrong_vals[:3]:
        m = int(pattern.replace("★", str(x)))
        assert m % 11 != 0 and abs(so - 2 * x) not in (0, 11, 22)
        if equal_case and x == so:
            wrong.append(slip(" + ".join(map(str, odd_pos)), "That is what the two stars must add up to together, the same as the other digits: {sum}. "
                              "Each star is half of that."))
        else:
            wrong.append((str(x), "Check it: with %d in both places the two sums are %d and %d + %d = %d. They are not equal and not 11 apart, "
                                  "so 11 does not divide %d." % (x, so, x, x, 2 * x, m)))
    text = "The number %s is divisible by 11. Both stars stand for the same digit. Which digit is it?" % pattern
    places = "1st, 3rd and 5th" if len(pattern) == 5 else "1st and 3rd"
    hints = [
        "Test for 11: add the digits in the odd places, then the digits in the even places. The two sums must be equal or differ by 11.",
        "The stars are both in even places, so their sum is double one digit: an even number.",
        "A similar one: 3★5★ has odd-place digits 3 + 5 = 8, so the stars add up to 8 and each is 4: 3454 = 11 × 314.",
    ]
    steps = [
        ("The digits in the %s places add up to %s = %d." % (places, " + ".join(map(str, odd_pos)), so), ""),
        ("The two stars must add up to %d, so each star is %d." % (se, d), ""),
        ("Check: %d = 11 × %d. So the star is %d." % (n, n // 11, d), ""),
    ]
    beats = [
        B("A number with two stars, both the same digit. 11 divides it exactly. Which digit is the star?",
          GIVEN("q", "%s is divisible by 11.  ★ = ?" % pattern),
          FIG("f", {"kind": "table", "rows": [list(pattern)], "note": "Both stars are the same digit."})),
        B("Here is the test for 11. Add the digits in the odd places, then the digits in the even places. The two sums must be equal, or differ by 11.",
          LB("r", "Test for 11: two sums equal, or differ by 11")),
        B("The digits in the %s places add up to %d." % (places, so), W("a", "%s = %d" % (" + ".join(map(str, odd_pos)), so))),
        B("The even places are the two stars. The same digit twice is double that digit, and a double is always even."),
    ]
    if equal_case:
        beats.append(ASK(key, "%d is even, so the two sums can be equal. What must the two stars add up to?" % so, so,
                         [so + 11, so - 1] if so - 1 != so + 11 else [so + 11, so + 2],
                         "For equal sums, the stars must add up to the same %d." % so))
        beats.append(B("So the two stars add up to %d, and half of %d is %d. Each star is %d." % (so, so, d, d),
                       W("c", "%d ÷ 2 = %d" % (so, d)), ANS("ans", "★ = %d" % d), CIRC("ans", "★ = %d" % d)))
    else:
        assert se == so + 11 or se == so - 11
        op = "+" if se > so else "−"
        beats.append(ASK(key, "%d is odd, so the two sums cannot be equal. They must differ by 11. What must the two stars add up to?" % so, se,
                         [so, 11] if so != 11 else [so + 1, 22],
                         "We need an even sum that is 11 away from %d." % so))
        beats.append(B("%d %s 11 is %d. So the two stars add up to %d, and half of %d is %d. Each star is %d." % (so, "plus" if op == "+" else "minus", se, se, se, d, d),
                       W("b", "%d %s 11 = %d" % (so, op, se)), W("c", "%d ÷ 2 = %d" % (se, d)), ANS("ans", "★ = %d" % d), CIRC("ans", "★ = %d" % d)))
    beats.append(B("Let's check. The number is %d, and 11 times %d is %d. It works!" % (n, n // 11, n), W("d", "11 × %d = %d" % (n // 11, n))))
    beats.append(B("So for 11: add every other digit, and compare the two sums. They must be equal, or 11 apart."))
    return Q("digit11_pair", diff, text, str(d), wrong, "Yes! %d = 11 × %d." % (n, n // 11), hints, steps, beats,
             answer_check=lambda o, p=pattern: o.isdigit() and int(p.replace("★", o)) % 11 == 0)


# ── which_div ───────────────────────────────────────────────────────────────

def which_div(k, opts, diff):
    """opts: four numbers, exactly one divisible by k. Tests: 9 (digit sum), 6/18/12 (two tests together), 4, 8."""
    good = [n for n in opts if n % k == 0]
    assert len(good) == 1, (k, opts, good)
    g = good[0]
    key = "wd%d_%d" % (k, g)
    parts = {6: (2, 3), 18: (2, 9), 12: (4, 3), 9: (9,), 3: (3,), 4: (4,), 8: (8,), 15: (3, 5)}[k]

    def passes(n, t):
        return n % t == 0

    def why_not(n):
        for t in parts:
            if not passes(n, t):
                if t == 2:
                    test = "%d is odd" % n
                elif t == 5:
                    test = "%d does not end in 0 or 5" % n
                elif t in (3, 9):
                    test = "the digits of %d add up to %s = %d, which is not in the %d times table" % (n, " + ".join(map(str, digits(n))), digit_sum(n), t)
                elif t == 4:
                    test = "the last two digits of %d make %d, which is not in the 4 times table" % (n, n % 100)
                else:
                    test = "the last three digits of %d make %d, which is not in the 8 times table" % (n, n % 1000)
                r = n % t
                return "Check it: %s. So %d does not divide %d%s: %d − %d = %d × %d, with %d left over." % (
                    test, t, n, "" if t == k else ", and neither does %d" % k, n, r, t, n // t, r)
        raise AssertionError

    wrong = [(str(n), why_not(n)) for n in opts if n != g]
    text = pick(key, ["Which of these numbers can be divided exactly by %d, with nothing left over?" % k,
                      "Only one of these numbers is a multiple of %d. Which one is it?" % k,
                      "Which one of these numbers does %d divide exactly?" % k])
    test_words = {
        9: "add the digits: the total must be in the 9 times table",
        3: "add the digits: the total must be in the 3 times table",
        4: "look at the last two digits: they must make a number in the 4 times table",
        8: "look at the last three digits: they must make a number in the 8 times table",
        6: "it must pass the test for 2 (even) and the test for 3 (digit sum in the 3 times table)",
        18: "it must pass the test for 2 (even) and the test for 9 (digit sum in the 9 times table)",
        12: "it must pass the test for 4 (last two digits) and the test for 3 (digit sum)",
        15: "it must pass the test for 3 (digit sum) and the test for 5 (ends in 0 or 5)",
    }[k]
    hints = [
        "You do not need long division: use the divisibility tests.",
        "For %d, %s." % (k, test_words),
        "A similar one: 4,356 has digits adding up to 18, which is in the 9 times table, so 9 divides 4,356.",
    ]
    if k in (6, 18, 12, 15):
        steps = [("%d = %d × %d, and the two parts share no factor, so the number must pass both tests." % (k, parts[0], parts[1]), "")]
    else:
        steps = [("Use the test for %d: %s." % (k, test_words), "")]
    steps.append(("None of the other three numbers passes every test.", ""))
    steps.append(("%d passes, so %d is divisible by %d." % (g, g, k), "%d \\div %d = %d" % (g, k, g // k)))
    opts_line = "Divisible by %d?  %s" % (k, ", ".join(map(str, opts)))
    beats = [
        B("Which of these four numbers can be divided exactly by %d? We do not need long division. There are quick tests." % k,
          GIVEN("q", opts_line)),
    ]
    if k in (6, 18, 12, 15):
        beats.append(ASK(key, "%d is %d times %d. So what must a number pass to be divisible by %d?" % (k, parts[0], parts[1], k),
                         "both tests, for %d and %d" % parts, ["just one of the two tests", "the test for %d only" % (parts[0] * parts[1] // gcd(*parts) if False else parts[1])],
                         "A number divisible by %d must be divisible by %d and by %d. So it must pass both tests." % (k, parts[0], parts[1]),
                         W("r", "%d = %d × %d" % (k, parts[0], parts[1]))))
    else:
        beats.append(B("Here is the test for %d: %s." % (k, test_words), LB("r", "Test for %d" % k)))
    others = [n for n in opts if n != g]
    for i, n in enumerate(others):
        failing = next(t for t in parts if not passes(n, t))
        if failing in (3, 9):
            s = digit_sum(n)
            beats.append(B("Try %d. Its digits add up to %d, and %d is not in the %d times table. So %d is out." % (n, s, s, failing, n),
                           W("o%d" % i, "%s = %d" % (" + ".join(map(str, digits(n))), s)), STRIKE("q", str(n))))
        elif failing == 2:
            beats.append(B("%d ends in %d, so it is odd. 2 does not divide it, so it is out." % (n, n % 10), STRIKE("q", str(n), "odd")))
        elif failing == 5:
            beats.append(B("%d ends in %d, not 0 or 5. So 5 does not divide it, and it is out." % (n, n % 10), STRIKE("q", str(n))))
        elif failing == 4:
            r = n % 100
            beats.append(B("%d ends in %d. 4 times %d is %d and 4 times %d is %d, so 4 skips %d. It is out." % (n, r, r // 4, 4 * (r // 4), r // 4 + 1, 4 * (r // 4 + 1), r),
                           LB("o%de" % i, "%d ends in %d" % (n, r)), W("o%d" % i, "4 × %d = %d" % (r // 4, 4 * (r // 4))),
                           W("o%df" % i, "4 × %d = %d" % (r // 4 + 1, 4 * (r // 4 + 1))), STRIKE("q", str(n))))
        elif failing == 8:
            r = n % 1000
            beats.append(B("%d ends in %d. 8 times %d is %d and 8 times %d is %d, so 8 skips %d. It is out." % (n, r, r // 8, 8 * (r // 8), r // 8 + 1, 8 * (r // 8 + 1), r),
                           LB("o%de" % i, "%d ends in %d" % (n, r)), W("o%d" % i, "8 × %d = %d" % (r // 8, 8 * (r // 8))),
                           W("o%df" % i, "8 × %d = %d" % (r // 8 + 1, 8 * (r // 8 + 1))), STRIKE("q", str(n))))
    gs = digit_sum(g)
    if 9 in parts or 3 in parts:
        t = 9 if 9 in parts else 3
        beats.append(ASK(key + "g", "Now %d. What do its digits add up to?" % g, gs, [gs + 1, gs - 2],
                         "Add them one at a time, slowly, and you reach %d." % gs))
        beats.append(B("%d is %d times %d, so %d passes the test for %d%s." % (gs, t, gs // t, g, t, "" if len(parts) == 1 else ", and the other test too"),
                       W("g1", "%s = %d" % (" + ".join(map(str, digits(g))), gs)), W("g2", "%d = %d × %d" % (gs, t, gs // t))))
    elif 4 in parts:
        r = g % 100
        beats.append(ASK(key + "g", "Now %d. Its last two digits make %d. Is %d in the 4 times table?" % (g, r, r), "Yes, 4 × %d = %d" % (r // 4, r), ["No, it is not"],
                         "4 times %d is %d. So the last two digits pass the test." % (r // 4, r)))
        beats.append(B("So %d passes the test for 4." % g, W("g1", "4 × %d = %d" % (r // 4, r))))
    else:
        r = g % 1000
        beats.append(ASK(key + "g", "Now %d. Its last three digits make %d. Is %d in the 8 times table?" % (g, r, r), "Yes, 8 × %d = %d" % (r // 8, r), ["No, it is not"],
                         "8 times %d is %d. So the last three digits pass the test." % (r // 8, r)))
        beats.append(B("So %d passes the test for 8." % g, W("g1", "8 × %d = %d" % (r // 8, r))))
    beats.append(B("%d divided by %d is %d, with nothing left over. So %d is our number." % (g, k, g // k, g),
                   W("g3", "%d ÷ %d = %d" % (g, k, g // k)), ANS("ans", "%d is divisible by %d" % (g, k)), CIRC("ans", str(g))))
    if len(parts) == 2:
        beats.append(B("Remember: for %d, one test is not enough. The number must pass both." % k))
    else:
        beats.append(B("Remember the quick test for %d. It saves a lot of dividing!" % k))
    return Q("which_div", diff, text, str(g), wrong, "Yes! %d ÷ %d = %d exactly." % (g, k, g // k), hints, steps, beats,
             answer_check=lambda o, k=k: int(o) % k == 0)


# ── count_multiples ─────────────────────────────────────────────────────────

def count_multiples(lo, hi, k, diff):
    first = -(-lo // k)
    last = hi // k
    n = last - first + 1
    assert n == len([x for x in range(lo, hi + 1) if x % k == 0])
    key = "cm%d_%d_%d" % (lo, hi, k)
    assert k * (first - 1) < lo and first > 1
    wrong = [
        slip("%d − %d" % (last, first), "That is only the number of jumps from the first multiple to the last: {sum}. Count the first one too: add 1."),
        slip("%d ÷ %d" % (k * last, k), "That counts every multiple of %d from %d up to %d: {sum}. Leave out the ones below %d." % (k, k, k * last, lo)),
        slip("%d − %d + 1" % (last, first - 1), "That starts from %d × %d = %d, which is below %d: {sum}. The first multiple inside is %d × %d = %d." % (
            k, first - 1, k * (first - 1), lo, k, first, k * first)),
    ]
    text = "How many numbers from %d to %d are divisible by %d?" % (lo, hi, k)
    hints = [
        "Numbers divisible by %d are in the %d times table. Find the first one and the last one in the range." % (k, k),
        "If the first is %d × a and the last is %d × b, the count is b − a + 1." % (k, k),
        similar([n], "A similar one: from 10 to 30, the multiples of 4 go from 4 × 3 = 12 to 4 × 7 = 28, so there are 7 − 3 + 1 = 5.",
                "A similar one: from 20 to 50, the multiples of 6 go from 6 × 4 = 24 to 6 × 8 = 48, so there are 8 − 4 + 1 = 5.",
                "A similar one: from 10 to 40, the multiples of 3 go from 3 × 4 = 12 to 3 × 13 = 39, so there are 13 − 4 + 1 = 10."),
    ]
    steps = [
        ("The first multiple of %d from %d is %d × %d = %d." % (k, lo, k, first, k * first), "%d \\times %d = %d" % (k, first, k * first)),
        ("The last multiple of %d up to %d is %d × %d = %d." % (k, hi, k, last, k * last), "%d \\times %d = %d" % (k, last, k * last)),
        ("So there are %d − %d + 1 = %d numbers." % (last, first, n), "%d - %d + 1 = %d" % (last, first, n)),
    ]
    beats = [
        B("We are counting the numbers from %d to %d that %d divides exactly. Those are the numbers in the %d times table." % (lo, hi, k, k),
          GIVEN("q", "From %d to %d: how many are divisible by %d?" % (lo, hi, k)),
          FIG("f", {"kind": "numberLine", "min": lo, "max": hi, "step": hi - lo, "tickLabels": "ends",
                    "points": [{"at": k * first, "label": str(k * first)}, {"at": k * last, "label": str(k * last)}],
                    "hops": [{"from": k * first, "to": k * last, "label": "jumps of %d" % k}],
                    "note": "Multiples of %d from %d to %d" % (k, lo, hi), "highlight": ["h0"]})),
        B("Writing them all out would take ages. So we find the first one and the last one, and count smartly."),
        B("%d times %d is %d, which is just too small. %d times %d is %d. So %d is the first." % (k, first - 1, k * (first - 1), k, first, k * first, k * first),
          W("a0", "%d × %d = %d" % (k, first - 1, k * (first - 1))), W("a", "%d × %d = %d" % (k, first, k * first)), CIRC("a", str(k * first))),
        B("Now the last one. %d times %d is %d, and one more step gives %d, which is past %d. So %d is the last." % (k, last, k * last, k * (last + 1), hi, k * last),
          W("b", "%d × %d = %d" % (k, last, k * last)), W("b1", "%d × %d = %d" % (k, last + 1, k * (last + 1))), CIRC("b", str(k * last))),
        ASK(key, "So we want the %s number in the table, up to the %s. How many numbers is that, counting both ends?" % (_ord(first), _ord(last)),
            n, [n - 1, last],
            "Taking away gives only the number of jumps from the first to the last. We count the first one too, so we add 1."),
        B("%d minus %d is %d jumps. Add 1 for the number we started on. That makes %d." % (last, first, last - first, n),
          W("c", "%d − %d + 1 = %d" % (last, first, n)), CIRC("c", "+ 1")),
        B("So %d numbers from %d to %d are divisible by %d." % (n, lo, hi, k), ANS("ans", "%d numbers" % n), CIRC("ans", "%d numbers" % n)),
        B("The plan: find the first and last multiples, see which numbers in the table they are, subtract, and add 1."),
    ]
    return Q("count_multiples", diff, text, str(n), wrong, "Yes! From %d × %d to %d × %d there are %d numbers." % (k, first, k, last, n),
             hints, steps, beats)


def _ord(n):
    if 10 <= n % 100 <= 20:
        return "%dth" % n
    return "%d%s" % (n, {1: "st", 2: "nd", 3: "rd"}.get(n % 10, "th"))


# ── count_factors ───────────────────────────────────────────────────────────

def count_factors(n, diff, story=None):
    ps = factor_pairs(n)
    fs = factors(n)
    c = len(fs)
    # Second way: from the prime powers, (a + 1)(b + 1)...
    pp = pf(n)
    c2 = 1
    for p in set(pp):
        c2 *= pp.count(p) + 1
    assert c == c2
    square = ps[-1][0] == ps[-1][1]
    key = "cf%d" % n
    root = ps[-1][0]
    if square:
        pairs = slip("%d + 1" % (len(ps) - 1), "That counts the factor pairs: %d pairs of two different numbers, and %d × %d, make {sum}. "
                     "Each pair of different numbers gives two factors; %d × %d gives one." % (len(ps) - 1, root, root, root, root))
        third = slip("%d × 2" % (len(ps) - 1), "That leaves out %d, from %d × %d: the %d pairs of different numbers give {sum}. But %d is a factor too: count it once." % (
            root, root, root, len(ps) - 1, root))
    else:
        pairs = slip("%d ÷ 2" % c, "That counts the factor pairs, not the factors: the %d factors make {sum} pairs. Count both numbers in every pair." % c)
        third = (str(c + 1), "Check it: %d factors would make %d ÷ 2 = %s pairs, but the factors of %d come in whole pairs: %d pairs, and %d × 2 = %d factors." % (
            c + 1, c + 1, plain(F(c + 1, 2)), n, len(ps), len(ps), c))
    wrong = [
        pairs,
        slip("%d − 2" % c, "That leaves out 1 and %d: {sum}. They are factors too." % n),
        third,
    ]
    if story:
        text = story % n
    else:
        text = pick(key, ["How many factors does the number %d have, counting 1 and %d too?" % (n, n),
                          "How many different whole numbers divide %d exactly, with nothing left over?" % n])
    hints = [
        "Factors come in pairs that multiply to make the number.",
        "Try 1, 2, 3, ... in order and write each pair. Stop when the pairs start to repeat.",
        "A similar one: 18 = 1 × 18 = 2 × 9 = 3 × 6, so 18 has 6 factors.",
    ]
    steps = [
        ("The factor pairs of %d are %s." % (n, ", ".join("%d × %d" % p for p in ps)), ""),
        ("So the factors are %s." % ", ".join(map(str, fs)), ""),
        ("That is %d factors." % c, ""),
    ]
    beats = [
        B("How many factors does %d have? A factor of %d divides it exactly, with nothing left over." % (n, n), GIVEN("q", "How many factors does %d have?" % n)),
        B("Factors always come with a partner. The two partners multiply to make %d. Start with the easy pair: 1 times %d." % (n, n),
          W("p1", "1 × %d = %d" % (n, n))),
    ]
    rest = ps[1:]
    if rest:
        p = rest[0]
        beats.append(ASK(key, "The next factor is %d. What is its partner?" % p[0], p[1], [n - p[0], p[1] + p[0]] if n - p[0] != p[1] + p[0] else [n - p[0], p[1] + 1],
                         "The partner is the number we multiply %d by to make %d." % (p[0], n)))
        beats.append(B("%d times %d is %d. That is our second pair." % (p[0], p[1], n), W("p2", "%d × %d = %d" % (p[0], p[1], n))))
        chunk = rest[1:]
        i = 3
        while chunk:
            part, chunk = chunk[:3], chunk[3:]
            beats.append(B("Keep going in order: %s." % ", ".join("%d times %d" % q for q in part),
                           *[W("p%d" % (i + j), "%d × %d = %d" % (q[0], q[1], n)) for j, q in enumerate(part)]))
            i += len(part)
    last = ps[-1]
    if square:
        beats.append(B("%d times %d: the two partners are the same number, so this pair gives only one factor." % (last[0], last[0])))
    else:
        beats.append(B("When do we stop? After %d the next factor is %d, and it is already on the board as a partner. So the pairs would only repeat." % (last[0], last[1])))
    pairs_n = len(ps)
    if square:
        beats.append(ASK(key + "c", "We have %d pairs, and one of them is a number times itself. How many factors is that?" % pairs_n, c, [2 * pairs_n, pairs_n],
                         "Each pair gives 2 factors, except the last, which gives only 1."))
        beats.append(B("%d pairs make %d factors, less 1 for the repeat: %d. So %d has %d factors." % (pairs_n, 2 * pairs_n, c, n, c),
                       W("s", "%d × 2 − 1 = %d" % (pairs_n, c)), LB("fl", ", ".join(map(str, fs))), ANS("ans", "%d has %d factors" % (n, c)),
                       CIRC("ans", "%d factors" % c)))
    else:
        beats.append(ASK(key + "c", "Now count. We have %d pairs, and each pair gives 2 different factors. How many factors is that?" % pairs_n, c,
                         [pairs_n, c + 1], "Each pair holds 2 factors. So we double %d." % pairs_n))
        beats.append(B("%d pairs, 2 factors in each, makes %d. So %d has %d factors. Here they all are, in order." % (pairs_n, c, n, c),
                       W("s", "%d × 2 = %d" % (pairs_n, c)), LB("fl", ", ".join(map(str, fs))), ANS("ans", "%d has %d factors" % (n, c)),
                       CIRC("ans", "%d factors" % c)))
    beats.append(B("So to count factors: write the pairs in order, stop when they start to repeat, and count 2 for each pair."))
    return Q("count_factors", diff, text, str(c), wrong, "Yes! %d has exactly %d factors." % (n, c), hints, steps, beats)


# ── hcf_lcm_other ───────────────────────────────────────────────────────────

def hcf_lcm_other(a, b, diff):
    h, l = gcd(a, b), lcm(a, b)
    other = h * l // a
    assert other == b and gcd(a, other) == h and lcm(a, other) == l
    key = "hlo%d_%d" % (a, b)
    wrong = [
        slip("%d ÷ %d" % (l, h), "That divides the LCM by the HCF: {sum}. Use HCF × LCM = the two numbers multiplied together."),
        slip("%d − %d" % (l, a), "That takes the number you know from the LCM: {sum}. The rule is about multiplying, not subtracting."),
        slip("%d × %d" % (h, l), "That is HCF × LCM, the two numbers multiplied together: {sum}. One more step: divide by %d." % a),
    ]
    text = "The HCF of two numbers is %d and their LCM is %d. One of the numbers is %d. What is the other number?" % (h, l, a)
    hints = [
        "For two numbers, HCF × LCM = the product of the two numbers.",
        "Multiply the HCF by the LCM, then divide by the number you know.",
        "A similar one: HCF 4, LCM 24, one number 8. Then 4 × 24 = 96 and 96 ÷ 8 = 12 is the other number.",
    ]
    steps = [
        ("HCF × LCM = %d × %d = %d." % (h, l, h * l), "%d \\times %d = %d" % (h, l, h * l)),
        ("This is the product of the two numbers, so the other number is %d ÷ %d = %d." % (h * l, a, b), "%d \\div %d = %d" % (h * l, a, b)),
    ]
    beats = [
        B("We know the H C F, %d, the L C M, %d, and one number, %d. We want the other number." % (h, l, a),
          GIVEN("q", "HCF = %d, LCM = %d, one number = %d" % (h, l, a)), LB("q2", "Other number = ?")),
        B("Here is a useful rule for two numbers: the H C F times the L C M equals the two numbers multiplied together.",
          LB("r", "HCF × LCM = first number × second number")),
        B("So multiply the H C F by the L C M. %d times %d is %d." % (h, l, h * l), W("a", "%d × %d = %d" % (h, l, h * l))),
        ASK(key, "%d is the two numbers multiplied together. One of them is %d. How do we find the other?" % (h * l, a),
            "%d ÷ %d" % (h * l, a), ["%d − %d" % (h * l, a), "%d × %d" % (h * l, a)],
            "If %d times the other number is %d, we undo the times by dividing." % (a, h * l)),
        B("%d divided by %d is %d." % (h * l, a, b), W("b", "%d ÷ %d = %d" % (h * l, a, b)), ANS("ans", "Other number = %d" % b), CIRC("ans", str(b))),
        B("Check: %d times %d is %d, the same as %d times %d." % (a, b, a * b, h, l), W("c", "%d × %d = %d" % (a, b, a * b))),
        B("So when you know the H C F, the L C M and one number: multiply the H C F and the L C M, then divide by the number you know."),
    ]
    return Q("hcf_lcm_other", diff, text, str(b), wrong, "Yes! %d × %d = %d = %d × %d." % (h, l, h * l, a, b), hints, steps, beats)


# ── greatest_common ─────────────────────────────────────────────────────────

def greatest_common(a, b, ndig, diff):
    l = lcm(a, b)
    top = 10 ** ndig - 1
    ans = top // l * l
    assert ans == max(x for x in range(10 ** (ndig - 1), top + 1) if x % a == 0 and x % b == 0)
    key = "gc%d_%d_%d" % (a, b, ndig)
    wrong = [
        slip("%d − %d" % (ans, l), "That is divisible by both, but it is not the greatest: {sum}. Add %d back and you stay within %d digits." % (l, ndig)),
    ]
    for m, other in ((a, b), (b, a)):
        x = top // m * m
        if x != ans and x % other and len(wrong) < 3 and str(x) not in [w for w, _ in wrong]:
            wrong.append(slip("%d × %d" % (m, top // m), "That is the greatest %d-digit multiple of %d: {sum}. But %d does not divide it." % (ndig, m, other)))
    x = top // (a * b) * (a * b)
    if len(wrong) < 3 and x not in (ans, ans - l):
        made = "%d × %d" % (a, b) if x == a * b else "%d × %d × %d" % (a, b, x // (a * b))
        wrong.append(slip(made, "That is a multiple of %d × %d: {sum}. The LCM, %d, is smaller than %d, so there is a greater number." % (a, b, l, a * b)))
    if len(wrong) < 3:
        wrong.append(slip("%d − %d × 2" % (ans, l), "That is divisible by both, but there are greater ones: {sum}. Keep adding %d while you stay within %d digits." % (l, ndig)))
    text = "What is the greatest %s-digit number that is divisible by both %d and %d?" % ({3: "3", 4: "4"}[ndig], a, b)
    k0 = ans // l
    land = k0 - 2 if k0 > 3 else k0 - 1
    hints = [
        "A number divisible by both %d and %d is a multiple of their LCM." % (a, b),
        "Find the LCM, then find its biggest multiple with %d digits." % ndig,
        "A similar one: divisible by 4 and 6 means a multiple of 12. The greatest 2-digit multiple of 12 is 12 × 8 = 96.",
    ]
    steps = [
        ("The LCM of %d and %d is %d." % (a, b, l), ""),
        ("%d ÷ %d = %d remainder %d." % (top, l, top // l, top % l), ""),
        ("So the greatest is %d × %d = %d." % (l, k0, ans), "%d \\times %d = %d" % (l, k0, ans)),
    ]
    ma = [b * i for i in range(1, l // b + 1)]
    beats = [
        B("We want the greatest %d-digit number that both %d and %d divide exactly." % (ndig, a, b),
          GIVEN("q", "Greatest %d-digit number divisible by %d and %d = ?" % (ndig, a, b))),
        B("A number that %d and %d both divide is a common multiple. So first find the L C M. Count up in %ds: %s. And %d times %d is %d." % (a, b, b, say_list(ma), a, l // a, l),
          LB("m", "Multiples of %d: %s" % (b, ", ".join(map(str, ma)))), W("a", "%d = %d × %d" % (l, a, l // a)), LB("l", "LCM = %d" % l)),
        ASK(key, "So our number must be in which times table?", "the %d times table" % l, ["the %d times table" % gcd(a, b), "the %d times table only" % a],
            "Every number that %d and %d both divide is a multiple of their L C M, %d." % (a, b, l)),
        B("Now we hunt for the biggest multiple of %d with %d digits. A good landmark: %d times %d is %d." % (l, ndig, l, land, l * land),
          W("b", "%d × %d = %d" % (l, land, l * land))),
    ]
    cur = l * land
    ops = []
    says = []
    i = 0
    while cur + l <= top + l:
        nxt = cur + l
        ops.append(W("s%d" % i, "%d + %d = %d" % (cur, l, nxt)))
        says.append("%d plus %d is %d." % (cur, l, nxt))
        i += 1
        if nxt > top:
            ops.append(STRIKE("s%d" % (i - 1), str(nxt), "%d digits" % (ndig + 1)))
            break
        cur = nxt
    beats.append(B("Keep adding %d. %s One more gives %d, and that has %d digits." % (l, " ".join(says[:-1]), cur + l, ndig + 1), *ops[:6]))
    beats.append(B("So the greatest %d-digit number is %d. That is %d times %d." % (ndig, ans, l, k0),
                   W("f", "%d × %d = %d" % (l, k0, ans)), ANS("ans", str(ans)), CIRC("ans", str(ans))))
    beats.append(B("The trap is stopping too early. Both numbers divide %d too, but it is not the greatest. Keep adding until the next one is too big." % (ans - l)))
    return Q("greatest_common", diff, text, str(ans), wrong, "Yes! %d = %d × %d, and the next multiple of %d has %d digits." % (ans, l, k0, l, ndig + 1),
             hints, steps, beats)


# ── The set ─────────────────────────────────────────────────────────────────

def items():
    out = []
    for a, b, d in [(84, 126, "Hard"), (60, 96, "Medium"), (72, 108, "Medium"), (90, 150, "Medium"), (48, 80, "Easy"),
                    (144, 180, "Hard"), (66, 110, "Medium"), (120, 168, "Hard")]:
        out.append(hcf_primes(a, b, d))
    for a, b, d in [(18, 24, "Easy"), (20, 35, "Medium"), (28, 42, "Medium"), (36, 48, "Hard"), (15, 25, "Easy"),
                    (45, 60, "Hard"), (32, 40, "Medium"), (54, 72, "Hard")]:
        out.append(lcm_primes_q(a, b, d))
    for a, b, how, d in [(36, 60, "minus", "Hard"), (42, 56, "plus", "Medium"), (48, 72, "divide", "Hard"), (30, 75, "minus", "Medium"),
                         (27, 63, "plus", "Hard"), (40, 60, "divide", "Medium"), (28, 70, "minus", "Hard"), (44, 66, "plus", "Medium")]:
        out.append(lcm_hcf_combo(a, b, how, d))
    for a, b, s, d in [(96, 120, 0, "Medium"), (84, 140, 1, "Hard"), (60, 84, 2, "Medium"), (126, 162, 3, "Hard"),
                       (72, 120, 4, "Medium"), (90, 126, 0, "Hard"), (108, 144, 2, "Hard"), (48, 84, 1, "Medium")]:
        out.append(hcf_story(a, b, s, d))
    for a, b, s, d in [(15, 20, 0, "Medium"), (12, 16, 1, "Easy"), (18, 24, 2, "Medium"), (20, 30, 3, "Medium"),
                       (24, 36, 0, "Hard"), (10, 25, 1, "Easy"), (16, 24, 2, "Hard"), (14, 21, 3, "Medium")]:
        out.append(lcm_story(a, b, s, d))
    for p, d in [("7★5★", "Medium"), ("4★7★", "Medium"), ("5★1★2", "Hard"), ("★47★", "Hard"), ("9★4★2", "Hard"), ("2★9★", "Medium"), ("8★3★1", "Hard")]:
        out.append(digit9_pair(p, d))
    for p, d in [("4★2★", "Hard"), ("7★1★", "Medium"), ("5★3★", "Hard"), ("2★0★3", "Hard"), ("9★1★", "Medium"), ("8★6★", "Hard")]:
        out.append(digit11_pair(p, d))
    for k, opts, d in [(9, [4716, 5824, 6131, 7424], "Easy"), (6, [3412, 5571, 4734, 2315], "Medium"), (18, [7452, 6834, 5391, 8216], "Hard"),
                       (12, [5314, 6732, 4518, 3390], "Hard"), (4, [6358, 7124, 5442, 9018], "Medium"), (8, [3524, 6260, 7416, 5130], "Medium"),
                       (15, [4330, 5105, 6035, 7425], "Medium"), (3, [3807, 4916, 5723, 6052], "Easy")]:
        out.append(which_div(k, opts, d))
    for lo, hi, k, d in [(100, 250, 7, "Medium"), (50, 300, 11, "Hard"), (200, 400, 9, "Medium"), (30, 150, 8, "Medium"),
                         (100, 500, 12, "Hard"), (70, 250, 6, "Medium"), (150, 350, 13, "Medium")]:
        out.append(count_multiples(lo, hi, k, d))
    for n, d in [(60, "Medium"), (72, "Medium"), (96, "Medium"), (100, "Hard"), (90, "Medium"), (48, "Easy"), (144, "Hard")]:
        out.append(count_factors(n, d))
    for a, b, d in [(48, 72, "Medium"), (60, 84, "Hard"), (45, 75, "Medium"), (36, 90, "Hard"), (56, 98, "Hard")]:
        out.append(hcf_lcm_other(a, b, d))
    for a, b, nd, d in [(15, 20, 3, "Hard"), (16, 24, 3, "Hard"), (18, 30, 3, "Hard"), (25, 40, 4, "Hard"), (14, 21, 3, "Medium")]:
        out.append(greatest_common(a, b, nd, d))
    return out
