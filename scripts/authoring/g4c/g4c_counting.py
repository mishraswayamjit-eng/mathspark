"""Grade 4 Counting & Arrangements (gr4_counting): new questions on the types the Grade 4 papers
ask (handshakes and matches, chords between points on a circle, numbers made from given digits
each used once, numbers below a limit, multiples in a range, odd or even numbers in a range,
digits used to number the pages of a book). Every answer is computed by a formula AND by brute
force listing (itertools or a loop), and item() asserts that the two agree.
"""
from fractions import Fraction as F
from itertools import combinations, permutations

from g4c_lib import (ANS, ASK, B, Bad, G, MARK, NOTE, STRIKE, W, ask_order, generate, item, pick, slip_v)

NODE = "gr4_counting"


def digits_text(ds, final_and=False):
    if final_and:
        return ", ".join(str(d) for d in ds[:-1]) + " and " + str(ds[-1])
    return ", ".join(str(d) for d in ds)


def slips_from(n, cands):
    """Three distractors from (value, note) candidates, skipping the answer and repeats. Each
    candidate is slip_v(made, note) (a named slip whose note writes its sum), or (value, note)
    with the value in the question and named in the note, or a "Check it" note for that value."""
    out = []
    for v, note in cands:
        if v == n or v <= 0 or str(v) in [o[0] for o in out]:
            continue
        out.append((str(v), note))
        if len(out) == 3:
            return out
    raise Bad("not enough distractors")


# ── 1. Handshakes, matches, games played twice ───────────────────────────────

def handshakes(r, i):
    mode = ["hand", "hand", "match", "twice", "hand"][i % 5]
    n = r.randint(5, 12)
    pairs = n * (n - 1) // 2
    brute = sum(1 for _ in combinations(range(n), 2))
    if mode == "hand":
        text = pick(("hs", i), ["At a party, {n} friends meet and each one shakes hands once with every other friend. How many handshakes are there in all?",
                                "{n} children stand in a circle. Every child shakes hands exactly once with every other child. How many handshakes take place?"]).format(n=n)
        ans, check = pairs, brute
        unit, each = "handshakes", "shakes hands with"
    elif mode == "match":
        text = "In a school kabaddi league, each of %d teams plays every other team exactly once. How many matches are played?" % n
        ans, check = pairs, brute
        unit, each = "matches", "plays"
    else:
        text = "In a chess club of %d players, every player plays every other player twice, once with white and once with black. How many games are played?" % n
        ans, check = 2 * pairs, 2 * brute
        unit, each = "games", "plays"
    # In "twice" the first candidate is the answer itself, so slips_from skips it.
    slips = slips_from(ans, [slip_v("%d × %d" % (n, n - 1), "That counts every pair twice, when A meets B and again when B meets A: {sum}. Halve it."),
                             slip_v("%d × %d ÷ 2" % (n, n - 1), "That counts each pair only once: {sum}. Every pair plays two games.") if mode == "twice"
                             else slip_v("%d × %d" % (n, n), "That counts everyone meeting themselves too: {sum}. Nobody %s themselves." % each.split()[0]),
                             slip_v("%d × %d ÷ 2 + %d" % (n, n - 1, n), "That adds the people to the pairs: {sum}. Count only the pairs."),
                             (2 * n, "Check it: %d ÷ %d = 2, but each of the %d meets %d others, not 2. List: the first meets %d, the next meets %d more, and so on." % (
                                 2 * n, n, n, n - 1, n - 1, n - 2))])
    seq = list(range(n - 1, 0, -1))
    sum_line = " + ".join(str(v) for v in seq) + " = %d" % pairs
    if len(sum_line) > 60:
        sum_line = "%d + %d + ... + 1 = %d" % (n - 1, n - 2, pairs)
    ch, ai = ask_order("hs%d" % i, "%d more" % (n - 2), ["%d more" % (n - 1), "%d more" % n])
    beats = [
        B("%d in all, and each pair meets once. How many %s?" % (n, "pairs" if mode == "twice" else unit), G("q", "%d in all. Each pair meets once. How many pairs?" % n)),
        B("Take them one at a time. The first one meets each of the others: that is %d." % (n - 1), W("l1", "First: %d new pairs" % (n - 1), label=True)),
        B("The second one has already met the first. How many new pairs does the second one make?",
          ask=ASK(ch, ai, "The second one has met the first already, so that pair is not new. Only the %d after it are new." % (n - 2))),
        B("%d more. Then the third makes %d more, and so on, down to 1 for the last but one." % (n - 2, n - 3), W("l2", "Then %d, %d, ... down to 1" % (n - 2, n - 3), label=True)),
        B("Add them all: that makes %d pairs." % pairs, W("l3", sum_line)),
        B("Check with a quick rule: each of the %d meets %d others, which counts every pair twice. %d times %d is %d, and half of that is %d." % (n, n - 1, n, n - 1, n * (n - 1), pairs),
          W("c1", "%d × %d = %d" % (n, n - 1, n * (n - 1))), W("c2", "%d ÷ 2 = %d" % (n * (n - 1), pairs))),
    ]
    if mode == "twice":
        beats.append(B("Each pair plays 2 games. 2 times %d is %d." % (pairs, ans), W("l4", "2 × %d = %d" % (pairs, ans))))
    beats.append(B("So there are %d %s." % (ans, unit), ANS("a", "%d %s" % (ans, unit)), MARK("a", "%d" % ans)))
    beats.append(B("The trap is counting each pair twice. A meeting B and B meeting A is the same pair."))
    steps = [("The first meets %d others, the next %d new ones, and so on." % (n - 1, n - 2), sum_line if len(sum_line) <= 60 else None),
             ("Quick rule: n × (n − 1) ÷ 2.", "%d × %d ÷ 2 = %d" % (n, n - 1, pairs))]
    if mode == "twice":
        steps.append(("Each pair plays twice.", "2 × %d = %d" % (pairs, ans)))
    return item("pairs_" + mode, "Medium" if mode != "twice" else "Hard", text, str(ans), F(ans), F(check), "Yes! %d %s." % (ans, unit), slips,
                ["Count the pairs, not the people.", "The first one meets %d others, the second meets %d new ones, and so on. Add them." % (n - 1, n - 2),
                 "A similar one: 4 friends make 3 + 2 + 1 = 6 handshakes."],
                steps, beats, board=None)


# ── 2. Chords between points on a circle ─────────────────────────────────────

def chords(r, i):
    back = i % 3 == 2
    n = r.randint(5, 10) if not back else r.randint(6, 12)
    c = n * (n - 1) // 2
    brute = sum(1 for _ in combinations(range(n), 2))
    if back:
        text = "Some points are marked on a circle, and every pair of points is joined by a straight line. %d lines are drawn in all. How many points are there?" % c
        ans, check = n, next(k for k in range(2, 50) if sum(1 for _ in combinations(range(k), 2)) == c)
        def lines_check(v):
            return (v, "Check it: with %d points there are %d × %d ÷ 2 = %d lines, not %d." % (v, v, v - 1, v * (v - 1) // 2, c))
        slips = slips_from(n, [lines_check(2 * n if 2 * n != c else n + 2), lines_check(n + 1), lines_check(n - 1), lines_check(c // 2)])
        beats = [
            B("Every pair of points on the circle is joined, and there are %d lines. How many points?" % c, G("q", "Points on a circle, every pair joined: %d lines." % c), G("q2", "How many points?")),
            B("With some number of points, the first point joins all the others, the next joins the rest, and so on. We add up until we reach %d." % c),
            B("Try adding 1, 2, 3 and so on. Which total do we need to reach?", ask=ASK(*ask_order("chb%d" % i, "%d" % c, ["%d" % (c + 1), "%d" % (2 * c)]),
                                                                                  "Each line is one pair of points. We need the pairs to add up to the %d lines." % c)),
            B("1 plus 2 plus 3 and so on up to %d makes %d." % (n - 1, c), W("l1", " + ".join(str(k) for k in range(1, n)) + " = %d" % c if n <= 10 else "1 + 2 + ... + %d = %d" % (n - 1, c))),
            B("The last number we added is %d, which is one less than the points. So there are %d points." % (n - 1, n), W("l2", "%d + 1 = %d" % (n - 1, n))),
            B("Check: %d times %d is %d, and half of it is %d lines." % (n, n - 1, n * (n - 1), c), W("c", "%d × %d = %d" % (n, n - 1, n * (n - 1))), W("c2", "%d ÷ 2 = %d" % (n * (n - 1), c))),
            B("So there are %d points." % n, ANS("a", "%d points" % n), MARK("a", "%d" % n)),
            B("With any number of points, the lines are 1 plus 2 plus 3 and so on, up to one less than the points. Add until you reach the total."),
        ]
        steps = [("Lines = 1 + 2 + ... + (points − 1).", None), ("1 + 2 + ... + %d = %d." % (n - 1, c), None), ("So there are %d points." % n, None)]
    else:
        text = pick(("ch", i), ["{n} points are marked on a circle. Every pair of points is joined by a straight line. How many lines are drawn?",
                                "Riya marks {n} dots on a round plate's rim and joins every dot to every other dot with a straight line. How many lines does she draw?"]).format(n=n)
        ans, check = c, brute
        slips = slips_from(c, [slip_v("%d × %d" % (n, n - 1), "That counts every line twice, once from each end: {sum}. Halve it."),
                               (n, "%d lines only join each point to its neighbour, round the circle. Every pair is joined." % n),
                               slip_v("%d − %d" % (c, n), "That leaves out the %d lines round the edge between neighbours: {sum}." % n),
                               slip_v("%d + %d" % (c, n), "That counts the %d lines round the edge twice: {sum}." % n)])
        beats = [
            B("%d points on a circle, and every pair is joined. How many lines?" % n, G("q", "%d points on a circle, every pair joined. Lines?" % n)),
            B("The first point joins each of the other %d." % (n - 1), W("l1", "First point: %d lines" % (n - 1), label=True)),
            B("The second point is already joined to the first. How many new lines does it add?",
              ask=ASK(*ask_order("ch%d" % i, "%d" % (n - 2), ["%d" % (n - 1), "%d" % n]), "Its line to the first point is already drawn. Only the %d after it are new." % (n - 2))),
            B("%d. Then %d, and so on down to 1." % (n - 2, n - 3), W("l2", " + ".join(str(k) for k in range(n - 1, 0, -1)) + " = %d" % c if n <= 10 else "%d + %d + ... + 1 = %d" % (n - 1, n - 2, c))),
            B("Check: each of the %d points has %d lines, which counts every line twice. %d times %d is %d, and half is %d." % (n, n - 1, n, n - 1, n * (n - 1), c),
              W("c", "%d × %d = %d" % (n, n - 1, n * (n - 1))), W("c2", "%d ÷ 2 = %d" % (n * (n - 1), c))),
            B("So %d lines are drawn." % c, ANS("a", "%d lines" % c), MARK("a", "%d" % c)),
            B("Every line has two ends. Counting lines from every point counts each line twice."),
        ]
        steps = [("The first point makes %d lines, the next %d new ones, and so on." % (n - 1, n - 2), None), ("Quick rule: n × (n − 1) ÷ 2.", "%d × %d ÷ 2 = %d" % (n, n - 1, c))]
    return item("chords_back" if back else "chords", "Hard", text, str(ans), F(ans), F(check), "Yes! That is %d." % ans, slips,
                ["Every line joins one pair of points.", "The first point joins all the others; each next point adds one fewer new line.",
                 "A similar one: 4 points on a circle give 3 + 2 + 1 = 6 lines."],
                steps, beats, board=None)


# ── 3. Numbers from given digits, each used once ─────────────────────────────

def digits_once(r, i):
    mode = ["odd4", "even4", "odd4", "zero3", "odd3", "zero3"][i % 6]
    if mode in ("odd4", "even4"):
        ds = r.sample([1, 2, 3, 4, 5, 6, 7, 8, 9], 4)
        want = "odd" if mode == "odd4" else "even"
        good = [d for d in ds if d % 2 == (1 if want == "odd" else 0)]
        if len(good) not in (1, 2, 3):
            raise Bad("shape")
        k = 4
    elif mode == "odd3":
        ds = r.sample([1, 2, 3, 4, 5, 6, 7, 8, 9], 3)
        want = pick(("o3", i), ["odd", "even"])
        good = [d for d in ds if d % 2 == (1 if want == "odd" else 0)]
        if len(good) not in (1, 2):
            raise Bad("shape")
        k = 3
    else:
        ds = [0] + r.sample([1, 2, 3, 4, 5, 6, 7, 8, 9], 2)
        r.shuffle(ds)
        want = None
        k = 3
    if want and len(good) > 1 and good[-1] == 1:
        # The counting board lists these digits in the question's order and would say "... and 1 are":
        # put the 1 first (same digits, same count).
        ds.remove(1)
        ds.insert(0, 1)
        good = [d for d in ds if d % 2 == (1 if want == "odd" else 0)]
    brute = sum(1 for p in permutations(ds, k) if p[0] != 0 and (want is None or p[-1] % 2 == (1 if want == "odd" else 0)))
    dtxt = digits_text(ds)
    if want:
        rest = k - 1
        per = 1
        for v in range(rest, 0, -1):
            per *= v
        ans = len(good) * per
        text = pick(("do", i), ["Using each of the digits {d} exactly once, how many {k}-digit {w} numbers can be made?",
                                "How many {k}-digit {w} numbers can be formed with the digits {d}, using each digit only once?"]).format(d=digits_text(ds, True), k=k, w=want)
        chain = " × ".join(str(v) for v in range(rest, 0, -1))
        other_kind = "even" if want == "odd" else "odd"
        chain_k = " × ".join(str(v) for v in range(k, 0, -1))
        # With one odd (or even) digit, per is the answer itself, so slips_from skips it.
        slips = slips_from(ans, [slip_v(chain_k, "That counts every number the digits can make: {sum}. Only the %s ones are wanted." % want),
                                 slip_v(chain, "That is only the numbers ending in %d: {sum}. Count them for every %s digit." % (good[0], want)),
                                 slip_v("%d × %d" % (k - len(good), per), "That counts the numbers that end in the %s digits: {sum}." % other_kind),
                                 slip_v("%d × %d" % (len(good) + 1, per), "That counts one ending too many: {sum}. There %s only %d %s digit%s." % (
                                     "is" if len(good) == 1 else "are", len(good), want, "" if len(good) == 1 else "s")),
                                 slip_v("%d × %s" % (len(good), " × ".join([str(k)] * (k - 1))), "That lets a digit be used more than once: {sum}. Each digit may be used only once."),
                                 slip_v("2 × %d" % ans, "That counts every number twice: {sum}.")])
        ch, ai = ask_order("do%d" % i, "its last digit is %s" % want, ["its first digit is %s" % want, "all its digits are %s" % want])
        slot = " ".join(["_"] * (k - 1)) + " [" + " or ".join(str(d) for d in good) + "]"
        beats = [
            B("We have the digits %s. Using each one only once, how many %d digit %s numbers can we make?" % (digits_text(ds, True), k, want),
              G("q", "Digits %s, each once. %d-digit %s numbers?" % (dtxt, k, want))),
            B("What makes a number %s?" % want, ask=ASK(ch, ai, "Only the ones digit decides whether a number is odd or even.")),
            B("So the last digit must be %s. %s. That is %d choice%s for the ones place." % (
                want, ("Our only %s digit is %d" % (want, good[0])) if len(good) == 1 else ("Our %s digits are %s" % (want, " and ".join(str(d) for d in good))),
                len(good), "" if len(good) == 1 else "s"), W("b", slot, label=True)),
            B("Say we put %d last. The other %d digits fill the other places: %s choices. That is %d numbers." % (good[0], rest, chain.replace(" × ", ", then "), per),
              W("c1", "%s = %d" % (chain, per)) if rest > 1 else W("c1", "2 × 1 = 2")),
        ]
        if len(good) > 1:
            beats.append(B("It is the same for each %s digit in the last place. %d times %d is %d." % (want, len(good), per, ans), W("c2", "%d × %d = %d" % (len(good), per, ans))))
        beats.append(B("So %d %s numbers can be made." % (ans, want), ANS("ans", "%d numbers" % ans), MARK("ans", "%d numbers" % ans)))
        beats.append(B("The plan: fill the place that has a rule first. Then count the choices for the other places and multiply."))
        steps = [("The last digit must be %s: %d choice%s." % (want, len(good), "" if len(good) == 1 else "s"), None),
                 ("The other places.", "%s = %d" % (chain, per)), ("Multiply.", "%d × %d = %d" % (len(good), per, ans))]
        qtype = "digits_" + want
    else:
        nz = [d for d in ds if d != 0]
        ans = 2 * 2 * 1
        text = pick(("dz", i), ["Using each of the digits {d} exactly once, how many 3-digit numbers can be made?",
                                "How many different 3-digit numbers can Arun make with the digits {d} if he uses each digit once?"]).format(d=digits_text(ds, True))
        slips = slips_from(ans, [slip_v("3 × 2 × 1", "That counts the numbers that start with 0 too: {sum}. A 3-digit number cannot start with 0."),
                                 slip_v("1 + 1 + 1", "That counts only one number for each digit: {sum}."),
                                 slip_v("2 × 1", "That counts the numbers for only one starting digit: {sum}. There are 2 starting digits."),
                                 slip_v("3 × 3", "That is {sum}, as if each digit could be used again. Each digit can be used only once.")])
        ch, ai = ask_order("dz%d" % i, "0", [str(nz[0]), str(nz[1])])
        lists = []
        for h in nz:
            others = [d for d in ds if d != h]
            lists.append("%d%d%d, %d%d%d" % (h, others[0], others[1], h, others[1], others[0]))
        beats = [
            B("Using each of the digits %s exactly once, how many 3-digit numbers can be made?" % digits_text(ds, True),
              G("q", "Digits %s, each once. 3-digit numbers?" % dtxt)),
            B("One of these digits cannot go in the hundreds place. Which one?", ask=ASK(ch, ai, "If 0 goes first, the number is not really a 3-digit number.")),
            B("So the hundreds digit is %d or %d: 2 choices. Start with %d: the other two digits can go either way round." % (nz[0], nz[1], nz[0]), W("m1", lists[0], label=True)),
            B("Start with %d and we get two more." % nz[1], W("m2", lists[1], label=True)),
            B("Count them: 2 numbers and 2 numbers. 2 plus 2 is 4.", W("c1", "2 + 2 = 4")),
            B("So 4 three-digit numbers can be made.", ANS("ans", "4 numbers"), MARK("ans", "4 numbers")),
            B("The trap is 3 times 2 times 1, which is 6. That also counts numbers that start with 0. Watch out for 0 at the front."),
        ]
        steps = [("0 cannot be the hundreds digit, so it has 2 choices.", None), ("Then 2 choices for the tens and 1 for the ones.", "2 × 2 × 1 = 4"), ("4 numbers.", None)]
        qtype = "digits_zero"
    return item(qtype, "Medium" if qtype != "digits_zero" else "Easy", text, str(ans), F(ans), F(brute), "Yes! %d numbers." % ans, slips,
                ["Fill the place with a rule first (the last digit for odd or even; the first digit cannot be 0).",
                 "Then count the choices for each other place and multiply.",
                 "A similar one: digits 1, 2, 3 each once make 2 odd 3-digit numbers ending in 1 and 2 ending in 3: 4 in all."],
                steps, beats, board="counting")


# ── 4. Numbers below (or above) a limit ──────────────────────────────────────

def below(r, i):
    ds = r.sample([0, 1, 2, 3, 4, 5, 6, 7, 8, 9], 4)
    if 0 not in ds and i % 2 == 0:
        ds[0] = 0
    lim = r.choice([3, 4, 5, 6, 7]) * 1000
    lead = [d for d in ds if d != 0 and d * 1000 < lim]
    if len(lead) not in (1, 2):
        raise Bad("shape")
    ans = len(lead) * 6
    brute = sum(1 for p in permutations(ds, 4) if p[0] != 0 and int("".join(map(str, p))) < lim)
    dtxt = digits_text(ds)
    text = "How many 4-digit numbers less than %d can be formed using the digits %s, each only once?" % (lim, digits_text(ds, True))
    slips = slips_from(ans, [slip_v("4 × 3 × 2 × 1" if 0 not in ds else "3 × 3 × 2 × 1", "That counts every 4-digit number the digits make: {sum}. Only those below %d are wanted." % lim),
                             slip_v("3 × 2 × 1", "That counts the numbers for only one thousands digit: {sum}.") if ans != 6
                             else slip_v("2 × 3 × 2 × 1", "That lets a digit that is too big, or 0, lead the number too: {sum}. Only %d keeps it below %d." % (lead[0], lim)),
                             slip_v("%d × 6" % (len(lead) + 1), "That lets one more digit lead the number: {sum}. Check which thousands digits keep it below %d." % lim),
                             slip_v("1 + 1 + 1 + 1", "That counts one number for each digit: {sum}.")])
    only = " or ".join(str(d) for d in lead)
    wrong = [d for d in ds if d not in lead]
    ch, ai = ask_order("bl%d" % i, "only " + only if len(lead) == 1 else only, ["%s or %d" % (only, wrong[0]), "any of them"])
    rest = [d for d in ds if d != lead[0]]
    beats = [
        B("Digits %s, each used once. We want the 4 digit numbers that are less than %d." % (digits_text(ds, True), lim),
          G("q", "digits %s: 4-digit numbers below %d" % (dtxt, lim))),
        B("The thousands digit decides whether a number is below %d. Which of our digits can go there?" % lim,
          ask=ASK(ch, ai, "0 cannot lead a 4 digit number. And a thousands digit of %d or more makes the number at least %d." % (lim // 1000, lim))),
        B("So the thousands digit is %s." % only, W("p1", "thousands: %s" % (("only " + only) if len(lead) == 1 else only), label=True)),
    ]
    if len(lead) == 2:
        beats.append(B("2 choices for the thousands. Then the other three digits fill the other places: 3 choices for the hundreds, 2 for the tens, 1 for the units.",
                       W("m", "2 × 3 × 2 × 1 = 12")))
    else:
        beats.append(B("The other three digits fill the other three places. 3 choices for the hundreds, then 2 for the tens, then 1 for the units.", W("m", "3 × 2 × 1 = 6")))
        perms = sorted(int(str(lead[0]) + "".join(map(str, p))) for p in permutations(rest, 3))
        beats.append(B("Let's list them to be sure.", W("l", ", ".join(str(v) for v in perms), label=True)))
    beats.append(B("So %d numbers can be formed." % ans, ANS("ans", "%d numbers" % ans), MARK("ans", "%d" % ans)))
    beats.append(B("Deal with the place that has a rule first. Here that was the thousands place. Then count the rest and multiply."))
    return item("below", "Hard", text, str(ans), F(ans), F(brute), "Yes! %d numbers." % ans, slips,
                ["The thousands digit decides whether the number is below %d." % lim, "Find which digits can lead, then fill the other 3 places: 3 × 2 × 1.",
                 "A similar one: digits 1, 5, 7, 8 below 5000: only 1 can lead, so 3 × 2 × 1 = 6 numbers."],
                [("Thousands digit: %s." % only, None), ("The other places.", "3 × 2 × 1 = 6"), ("Numbers below %d." % lim, "%d × 6 = %d" % (len(lead), ans))],
                beats, board="counting")


# ── 5. Two-digit multiples of k ──────────────────────────────────────────────

def mult2(r, i):
    k = [6, 7, 8, 9, 11, 12][r.randrange(6)]
    first_m = -(-10 // k)
    last_m = 99 // k
    ans = last_m - first_m + 1
    brute = sum(1 for v in range(10, 100) if v % k == 0)
    text = pick(("m2", i), ["How many 2-digit numbers are there in the {k} times table?", "How many 2-digit numbers can be divided exactly by {k}?"]).format(k=k)
    past = [k * (last_m + 1), k * (last_m + 2)]
    if first_m > 1:
        two_more = slip_v("%d + 2" % ans, "That counts past both ends: %d × %d = %d and %d × %d = %d are not 2-digit numbers: {sum}." % (
            k, first_m - 1, k * (first_m - 1), k, last_m + 1, past[0]))
    else:
        two_more = slip_v("%d + 2" % ans, "That counts %d × %d = %d and %d × %d = %d too, which have 3 digits: {sum}." % (k, last_m + 1, past[0], k, last_m + 2, past[1]))
    n90 = 90 // k if 90 // k != ans else ans + 3
    # With first_m = 1 (k = 11 or 12) the first candidate is the answer itself, so slips_from skips it.
    slips = slips_from(ans, [slip_v("%d + 1" % ans, "That counts %d × 1 = %d too, which has only 1 digit: {sum}." % (k, k)) if first_m == 2
                             else slip_v("%d − 1 + 1" % last_m, "That counts from %d × 1: {sum}." % k),
                             slip_v("%d − %d" % (last_m, first_m), "That counts the jumps but forgets to add 1: {sum}. Both the first and the last count."),
                             slip_v("%d + 1" % ans, "That also counts %d × %d = %d, which has 3 digits: {sum}." % (k, last_m + 1, past[0])),
                             two_more,
                             (n90, "Check it: %d × %d = %d, and that many multiples of %d is not the count from %d to %d." % (n90, k, n90 * k, k, k * first_m, k * last_m))])
    first, last = k * first_m, k * last_m
    ch, ai = ask_order("m2%d" % i, "%d: too big, it has 3 digits" % (k * (last_m + 1)), ["%d: still a 2-digit number" % (k * (last_m + 1))])
    beats = [
        B("How many 2-digit numbers are multiples of %d?" % k, G("q", "2-digit multiples of %d: how many?" % k)),
        B("Multiples of %d are the %d times table. The first one with 2 digits is %d." % (k, k, first), W("c1", "%d × %d = %d" % (k, first_m, first))),
        B("Now the biggest one. %d times %d is %d. What about %d times %d?" % (k, last_m, last, k, last_m + 1),
          W("c2", "%d × %d = %d" % (k, last_m, last)), W("c3", "%d × %d = %d" % (k, last_m + 1, k * (last_m + 1))),
          ask=ASK(ch, ai, "%d has 3 digits, so it is too big." % (k * (last_m + 1)))),
        B("So our multiples go from %d times %d up to %d times %d." % (k, first_m, k, last_m), W("r", "%d × %d, ... , %d × %d" % (k, first_m, k, last_m), label=True)),
        B("Now count the multipliers from %d to %d. Subtract, and add 1 because both ends count: %d." % (first_m, last_m, ans),
          W("c4", "%d − %d + 1 = %d" % (last_m, first_m, ans))),
        B("So there are %d two-digit multiples of %d." % (ans, k), ANS("ans", "%d numbers" % ans), MARK("ans", "%d numbers" % ans)),
        B("Find the first and the last, then count, remembering both ends."),
    ]
    return item("mult2", "Medium", text, str(ans), F(ans), F(brute), "Yes! From %d to %d there are %d multiples of %d." % (first, last, ans, k), slips,
                ["Find the smallest and the largest 2-digit multiples of %d." % k, "Count the multipliers from the first to the last, including both.",
                 "A similar one: 2-digit multiples of 7 run from 7 × 2 = 14 to 7 × 14 = 98, so 14 − 2 + 1 = 13."],
                [("First 2-digit multiple.", "%d × %d = %d" % (k, first_m, first)), ("Last 2-digit multiple.", "%d × %d = %d" % (k, last_m, last)),
                 ("Count them.", "%d − %d + 1 = %d" % (last_m, first_m, ans))],
                beats, board="counting")


# ── 6. Multiples of k between a and b ────────────────────────────────────────

def between(r, i):
    k = r.choice([3, 4, 6, 7, 8, 9])
    a = r.randint(20, 150)
    b = a + r.randint(40, 120)
    fm = a // k + 1
    lm = (b - 1) // k
    ans = lm - fm + 1
    brute = sum(1 for v in range(a + 1, b) if v % k == 0)
    if ans < 4:
        raise Bad("small")
    text = pick(("bt", i), ["How many numbers between {a} and {b} are exactly divisible by {k}?", "How many multiples of {k} are there between {a} and {b}?"]).format(a=a, b=b, k=k)
    first, last = k * fm, k * lm

    def count_check(v):
        """Put v back: v multiples from the first one end at k × (fm + v − 1)."""
        end = fm + v - 1
        where = "which is not between %d and %d" % (a, b) if k * end >= b else "but the last one before %d is %d × %d = %d" % (b, k, lm, last)
        return (v, "Check it: starting at %d × %d, %d numbers end at %d × (%d + %d − 1) = %d × %d = %d, %s." % (k, fm, v, k, fm, v, k, end, k * end, where))
    ends = [e for e in (a, b) if e % k == 0]
    if ends:
        one_more = slip_v("%d + 1" % ans, "That also counts %d, but between %d and %d leaves out the ends: {sum}." % (ends[0], a, b))
    else:
        one_more = count_check(ans + 1)
    if len(ends) == 2:
        two_more = slip_v("%d + 2" % ans, "That also counts %d and %d, but between leaves out the ends: {sum}." % (a, b))
    else:
        two_more = count_check(ans + 2)
    slips = slips_from(ans, [slip_v("%d − %d" % (lm, fm), "That counts the jumps, not the numbers: {sum}. Add 1 because both the first and the last count."),
                             one_more, count_check((b - a) // k + 2), two_more])
    ch, ai = ask_order("bt%d" % i, "%d − %d + 1 = %d" % (lm, fm, ans), ["%d − %d = %d" % (lm, fm, lm - fm), "%d + %d = %d" % (lm, fm, lm + fm)])
    beats = [
        B("How many numbers between %d and %d are in the %d times table?" % (a, b, k), G("q", "Multiples of %d between %d and %d: how many?" % (k, a, b))),
        B("Do we count %d and %d themselves?" % (a, b), ask=ASK(*ask_order("bu%d" % i, "No, between leaves out the ends", ["Yes, both ends count"]),
                                                              "Between means the numbers strictly inside, so %d and %d themselves are not counted." % (a, b))),
        B("Between leaves out the ends. The first multiple of %d after %d is %d, which is %d times %d." % (k, a, first, k, fm),
          W("a1", "%d = %d × %d" % (first, k, fm))),
        B("The last one before %d is %d, which is %d times %d." % (b, last, k, lm), W("b1", "%d = %d × %d" % (last, k, lm))),
        B("So we are counting from multiple number %d to multiple number %d in the table. Subtract to get the jumps, and add 1 because both ends count. That makes %d." % (fm, lm, ans),
          W("c", "%d − %d + 1 = %d" % (lm, fm, ans))),
        B("So there are %d numbers." % ans, ANS("ans", "%d numbers" % ans), MARK("ans", "%d" % ans)),
        B("The classic slip is forgetting that plus 1. Find the first and the last, see which numbers they are in the table, subtract, and add 1."),
    ]
    return item("between", "Hard", text, str(ans), F(ans), F(brute), "Yes! From %d to %d in steps of %d." % (first, last, k), slips,
                ["Find the first multiple of %d after %d and the last one before %d." % (k, a, b), "See which numbers they are in the %d times table, subtract and add 1." % k,
                 "A similar one: multiples of 3 between 60 and 100 run from 63 = 3 × 21 to 99 = 3 × 33, so 33 − 21 + 1 = 13."],
                [("First multiple.", "%d = %d × %d" % (first, k, fm)), ("Last multiple.", "%d = %d × %d" % (last, k, lm)), ("Count.", "%d − %d + 1 = %d" % (lm, fm, ans))],
                beats, board="counting")


# ── 7. From 1 to N: divisible by k ───────────────────────────────────────────

def from1(r, i):
    k = r.choice([6, 7, 8, 9, 11, 12])
    N = r.randint(100, 400)
    if N % k == 0:
        raise Bad("end")
    m = N // k
    brute = sum(1 for v in range(1, N + 1) if v % k == 0)
    text = pick(("f1", i), ["How many numbers from 1 to {N} are divisible by {k}?", "Sita writes the numbers from 1 to {N}. How many of them can be divided exactly by {k}?"]).format(N=N, k=k)
    slips = slips_from(m, [slip_v("%d + 1" % m, "That also counts %d × %d = %d, which is past %d: {sum}." % (k, m + 1, k * (m + 1), N)),
                           slip_v("%d − 1" % m, "That leaves out one multiple: {sum}. The first one is %d itself, %d × 1." % (k, k)),
                           slip_v("%d ÷ 10" % (N - N % 10), "That counts the multiples of 10 instead: the last one up to %d is %d, and {sum}. Count the multiples of %d." % (N, N - N % 10, k)),
                           slip_v("%d + 2" % m, "That counts %d × %d = %d and %d × %d = %d too, which are past %d: {sum}." % (k, m + 1, k * (m + 1), k, m + 2, k * (m + 2), N))])
    ch, ai = ask_order("f1%d" % i, "%d" % (k * m), ["%d" % (k * (m - 1)), "%d" % (k * (m + 1))])
    beats = [
        B("We are counting the numbers from 1 to %d that %d divides exactly, with nothing left over." % (N, k), G("q", "From 1 to %d: how many are divisible by %d?" % (N, k))),
        B("Divisible by %d means the number is in the %d times table. So we are counting multiples of %d." % (k, k, k), W("idea", "divisible by %d = a multiple of %d" % (k, k), label=True)),
        B("Which is the last multiple of %d that does not go past %d?" % (k, N), ask=ASK(ch, ai, "%d is past %d. The last multiple inside the range is %d." % (k * (m + 1), N, k * m))),
        B("%d times %d is %d. One more step gives %d, and that is past %d." % (k, m, k * m, k * (m + 1), N),
          W("top", "%d × %d = %d" % (k, m, k * m)), W("over", "%d × %d = %d" % (k, m + 1, k * (m + 1))), STRIKE("over", "%d" % (k * (m + 1)), "past %d" % N)),
        B("Our range begins at 1, and the first multiple, %d, is already inside. So all %d multiples count." % (k, m), W("first", "%d × 1 = %d" % (k, k))),
        B("So %d numbers from 1 to %d are divisible by %d." % (m, N, k), ANS("ans", "%d numbers" % m), MARK("ans", "%d" % m)),
        B("When the range starts at 1, just find the last multiple and see which number it is in the times table."),
    ]
    return item("from1", "Medium", text, str(m), F(m), F(brute), "Yes! %d × %d = %d is the last one." % (k, m, k * m), slips,
                ["Count the multiples of %d up to %d." % (k, N), "Find the last multiple of %d that is not more than %d, and see which number it is in the table." % (k, N),
                 "A similar one: from 1 to 50, multiples of 7 go up to 7 × 7 = 49, so there are 7."],
                [("Last multiple up to %d." % N, "%d × %d = %d" % (k, m, k * m)), ("So there are %d multiples." % m, None)],
                beats, board="counting")


# ── 8. Odd or even numbers from a to b ───────────────────────────────────────

def odd_even(r, i):
    want = "Odd" if i % 2 == 0 else "Even"
    par = 1 if want == "Odd" else 0
    # Whole runs of ten, and both ends of the other kind: the check "runs × 5" then holds exactly.
    a = 10 * r.randint(2, 30) + (0 if par == 1 else 1)
    runs = r.randint(2, 9)
    b = a + 10 * runs
    first = a if a % 2 == par else a + 1
    last = b if b % 2 == par else b - 1
    ans = (last - first) // 2 + 1
    brute = sum(1 for v in range(a, b + 1) if v % 2 == par)
    assert ans == 5 * runs
    text = pick(("oe", i), ["How many {w} numbers are there from {a} to {b}?", "Manu counts every {w} number from {a} up to {b}. How many does he count?"]).format(w=want.lower(), a=a, b=b)
    span = last - first
    # a and b are both of the other kind, so counting them as well gives ans + 2 (= (b − a) ÷ 2 + 2).
    assert (b - a) // 2 + 2 == ans + 2 and a % 2 != par and b % 2 != par
    slips = slips_from(ans, [slip_v("(%d − %d) ÷ 2" % (last, first), "That is the number of jumps of 2: {sum}. There is one more number than jumps."),
                             slip_v("%d + 2" % ans, "That also counts the two ends, %d and %d, which are not %s: {sum}." % (a, b, want.lower())),
                             slip_v("%d − %d + 1" % (b, a), "That is every number from %d to %d: {sum}. Only the %s ones count." % (a, b, want.lower())),
                             slip_v("%d − 1" % ans, "That leaves out one end: {sum}.")])
    ch, ai = ask_order("oe%d" % i, "%d" % first, ["%d" % (first + 1), "%d" % (first - 1)])
    ch2, ai2 = ask_order("of%d" % i, "%d" % ans, ["%d" % (span // 2), "%d" % span])
    beats = [
        B("From %d to %d, how many of the numbers are %s? Let's count them without writing every one." % (a, b, want.lower()), G("q", "%s numbers from %d to %d: how many?" % (want, a, b))),
        B("Where does our list start? Which is the first %s number in the range?" % want.lower(), ask=ASK(ch, ai, "%d is the first %s number from %d onwards." % (first, want.lower(), a))),
        B("So we start at %d. And the last one is %d." % (first, last), W("ends", "first %d       last %d" % (first, last), label=True)),
        B("From %d to %d is %d. Each jump is 2, so that is %d jumps." % (first, last, span, span // 2), W("span", "%d − %d = %d" % (last, first, span)), W("j", "%d ÷ 2 = %d" % (span, span // 2))),
        B("%d jumps. So how many numbers are on our list?" % (span // 2), ask=ASK(ch2, ai2, "Think of fence posts. 1 jump joins 2 numbers, and 2 jumps join 3. There is always one more number than jumps.")),
        B("One more than the jumps: %d plus 1 is %d." % (span // 2, ans), W("cnt", "%d + 1 = %d" % (span // 2, ans))),
        B("Check another way. Any 10 numbers in a row hold 5 %s ones. From %d to %d there are %d runs of 10, and %d at the end is not %s, so it adds nothing." % (
            want.lower(), a, b, runs, b, want.lower()), W("chk", "%d × 5 = %d" % (runs, ans))),
        B("So there are %d %s numbers from %d to %d." % (ans, want.lower(), a, b), ANS("ans", "%d %s numbers" % (ans, want.lower())), MARK("ans", "%d" % ans)),
        B("First one, last one, count the jumps of 2, and add 1. The add 1 is the step people forget."),
    ]
    return item("odd_even", "Medium", text, str(ans), F(ans), F(brute), "Yes! From %d to %d in jumps of 2." % (first, last), slips,
                ["Find the first and the last %s number in the range." % want.lower(), "Count the jumps of 2 between them, then add 1.",
                 "A similar one: odd numbers from 100 to 140 run from 101 to 139: 38 ÷ 2 = 19 jumps, so 20 numbers."],
                [("First and last.", None), ("Jumps of 2.", "(%d − %d) ÷ 2 = %d" % (last, first, span // 2)), ("Add 1.", "%d + 1 = %d" % (span // 2, ans))],
                beats, board="counting")


# ── 9. Digits used to number the pages of a book ─────────────────────────────

def pages(r, i):
    N = r.randint(30, 99) if i % 3 != 2 else r.randint(101, 250)
    brute = sum(len(str(p)) for p in range(1, N + 1))
    two = min(N, 99) - 9
    three = max(0, N - 99)
    ans = 9 + 2 * two + 3 * three
    text = pick(("pg", i), ["A book has {N} pages. How many digits are used to number all the pages?",
                            "Rahul numbers the pages of his scrapbook from 1 to {N}. How many digits does he write in all?"]).format(N=N)
    tail = " + 3 × %d" % three if three else ""
    slips = slips_from(ans, [slip_v("2 × %d" % N, "That counts 2 digits on every page: {sum}. Pages 1 to 9 use only 1 digit each."),
                             (N, "%d is the number of pages. Many pages use more than one digit." % N),
                             slip_v("9 + 2 × %d" % (N - 9), "That gives every page from 10 onwards 2 digits: {sum}. Pages from 100 use 3.") if three
                             else slip_v("9 + 2 × (%d − 10)" % N, "That counts the pages from 10 to %d as %d − 10 = %d, one too few: {sum}. From 10 to %d there are %d − 9 = %d pages." % (
                                 N, N, N - 10, N, N, N - 9)),
                             slip_v("9 + 2 × %d%s" % (two + 1, tail), "That counts one extra 2-digit page: {sum}. Pages 10 to 99 are 90 pages." if three
                                    else "That counts one extra 2-digit page: {sum}. From 10 to %d there are %d − 9 = %d pages." % (N, N, two))])
    ch, ai = ask_order("pg%d" % i, "pages 1 to 9", ["pages 1 to 10", "pages 0 to 9"])
    beats = [
        B("A book with %d pages. Every page has its number printed on it, and we are counting all the digits in those numbers." % N, G("q", "A book has %d pages. How many digits?" % N)),
        B("Careful: this is not the same as counting pages. Page 5 uses 1 digit, but page 50 uses 2.", W("eg", "page 5: 1 digit      page 50: 2 digits", label=True)),
        B("So we sort the pages by how many digits they use. Which pages use just 1 digit?", ask=ASK(ch, ai, "Page 10 already needs 2 digits, a 1 and a 0. And there is no page 0. So the 1 digit pages are 1 to 9.")),
        B("That is 9 pages with 1 digit each. 9 digits so far.", W("d1", "9 × 1 = 9")),
    ]
    if three:
        beats.append(B("Next, pages 10 to 99 use 2 digits. That is 90 pages, and 90 times 2 is 180 digits.", W("p2", "99 − 9 = 90"), W("d2", "90 × 2 = 180")))
        beats.append(B("Then pages 100 to %d use 3 digits. %d minus 99 is %d pages, and %d times 3 is %d." % (N, N, three, three, 3 * three),
                       W("g3", "pages 100 to %d: 3 digits" % N, label=True), W("p3", "%d − 99 = %d" % (N, three)), W("d3", "%d × 3 = %d" % (three, 3 * three))))
        beats.append(B("Add up the digits: 9 plus 180 plus %d makes %d." % (3 * three, ans), W("tot", "9 + 180 + %d = %d" % (3 * three, ans))))
    else:
        beats.append(B("Next come the 2 digit pages, from 10 up to %d. %d minus 9 is %d pages, and %d times 2 is %d digits." % (N, N, two, two, 2 * two),
                       W("p2", "%d − 9 = %d" % (N, two)), W("d2", "%d × 2 = %d" % (two, 2 * two))))
        beats.append(B("Now add up the digits: 9 plus %d makes %d." % (2 * two, ans), W("tot", "9 + %d = %d" % (2 * two, ans))))
    beats.append(B("So numbering all %d pages takes %d digits." % (N, ans), ANS("ans", "%d digits" % ans), MARK("ans", "%d" % ans)))
    beats.append(B("Group the pages by the length of their numbers, work out each group, and add them up."))
    steps = [("Pages 1 to 9: 1 digit each.", "9 × 1 = 9"), ("Pages 10 to %d: 2 digits each." % min(N, 99), "%d × 2 = %d" % (two, 2 * two))]
    if three:
        steps.append(("Pages 100 to %d: 3 digits each." % N, "%d × 3 = %d" % (three, 3 * three)))
    steps.append(("Add.", "%s = %d" % (" + ".join(str(v) for v in [9, 2 * two] + ([3 * three] if three else [])), ans)))
    return item("pages", "Hard" if three else "Medium", text, str(ans), F(ans), F(brute), "Yes! %d digits." % ans, slips,
                ["Pages 1 to 9 use 1 digit each; pages 10 to 99 use 2 digits each; pages from 100 use 3.",
                 "Count the pages in each group, multiply by the digits each uses, and add.",
                 "A similar one: 50 pages use 9 + 41 × 2 = 91 digits."],
                steps, beats, board="counting")


def build():
    out = []
    out += generate("handshakes", 5, handshakes, NODE)
    out += generate("chords", 3, chords, NODE)
    out += generate("digits_once", 6, digits_once, NODE)
    out += generate("below", 4, below, NODE)
    out += generate("mult2", 4, mult2, NODE)
    out += generate("between", 4, between, NODE)
    out += generate("from1", 3, from1, NODE)
    out += generate("odd_even", 4, odd_even, NODE)
    out += generate("pages", 3, pages, NODE)
    return out
