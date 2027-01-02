"""Grade 5 Addition & Subtraction: Easy questions with five- and six-digit numbers (round two, G5C).

Sums and differences in stories, how much more to reach a target, the greatest and smallest
numbers from digits, change from a payment, estimating by rounding, a missing digit in a sum
and a copying mistake to undo, in Indian contexts and with Indian commas (1,48,650).

Each type function draws clean numbers, computes the answer with exact integer arithmetic,
builds each wrong choice as a slip (text, note, calc): `calc` is the slip's arithmetic with
the question's numbers, and the build recomputes it from the string (examlib.strict_problems).
A carry or borrow slip is offered only when that carry or borrow really happens in the sum.
The answer is re-derived a second way and asserted with need().

The lessons end on one written column sum ("24,385 + 7,968 = 32,353"), the shape the
place-value board animates; a missing digit works the whole missing number first and then
reads the digit off it.
"""
import itertools

import examlib
from examlib import ASK, B, MARK, W, Retry, need, person, retry_unless

NODE = "gr5_operations1"

PLACE = {0: "ones", 1: "tens", 2: "hundreds", 3: "thousands", 4: "ten thousands", 5: "lakhs"}


def item(**kw):
    """examlib.item, but a wrong choice whose note happens to share a number with the answer
    (the kind-note rule forbids that) means new numbers are drawn, not a failed build."""
    it = examlib.item(**kw)
    for w in it["wrong"]:
        if w[0].strip().lower() != it["ans"].strip().lower() and examlib.note_problems(w[1], it["ans"], False):
            raise Retry()
    return it


def ic(x):
    """A whole number with Indian commas: 7,968; 32,353; 1,48,650."""
    x = int(x)
    need(x >= 0, "ic takes whole numbers")
    s = str(x)
    if len(s) <= 3:
        return s
    head, tail = s[:-3], s[-3:]
    parts = []
    while len(head) > 2:
        parts.insert(0, head[-2:])
        head = head[:-2]
    if head:
        parts.insert(0, head)
    return ",".join(parts + [tail])


def digit(x, k):
    return (x // 10 ** k) % 10


def carries(a, b):
    """The places that receive a carried 1 when a + b is added in columns (1 = tens, 2 = hundreds, …)."""
    out, c = [], 0
    for k in range(max(len(str(a)), len(str(b))) + 1):
        s = digit(a, k) + digit(b, k) + c
        c = 1 if s >= 10 else 0
        if c:
            out.append(k + 1)
    return out


def borrows(a, b):
    """The places lent from when b is taken from a in columns, where the lending digit is not 0
    (so the slip 'borrowed but did not make that digit 1 less' is a plain one)."""
    out, br = [], 0
    for k in range(len(str(a))):
        da = digit(a, k) - br
        if da < digit(b, k):
            br = 1
            if digit(a, k + 1) >= 1 and k + 1 <= 3:
                # The lender itself must not have been lent from already (a chain through it).
                out.append(k + 1)
        else:
            br = 0
    # A lender that was also lent from reads badly as one slip: keep only clean ones.
    clean = []
    for p in out:
        if p - 1 not in out or p == 1:
            clean.append(p)
    return clean


def carry_slips(a, b, total_of, fmt, pre=""):
    """Wrong choices for forgetting one carried 1 in a + b (tens, hundreds or thousands only)."""
    out = []
    for p in carries(a, b):
        if p > 3:
            continue
        v = total_of(a + b - 10 ** p)
        out.append((fmt(v), "%sThis forgets to carry 1 into the %s column, so that column comes out 1 short." % (pre, PLACE[p]),
                    "%d + %d − %d" % (a, b, 10 ** p)))
    return out


def borrow_slips(a, b, fmt, pre=""):
    out = []
    for p in borrows(a, b):
        out.append((fmt(a - b + 10 ** p), "%sThis borrows from the %s but forgets to make the %s digit 1 less." % (pre, PLACE[p], PLACE[p]),
                    "%d − %d + %d" % (a, b, 10 ** p)))
    return out


def column_beats(a, b, op):
    """The two beats that say how to set out a column sum (no numbers beyond the question's)."""
    if op == "+":
        return B("Write the numbers one under the other, ones under ones and tens under tens. "
                 "Add from the ones, and carry 1 whenever a column makes 10 or more.")
    return B("Write the bigger number on top, ones under ones. Take away from the ones. "
             "When the top digit is too small, borrow 1 from the next place and make that digit 1 less.")


def rounded(x):
    return ic(int(round(x, -3)))


# ── 1. Add in a story (Easy) ─────────────────────────────────────────────────

SUMS = [
    ("a", "A library in Pune had {a} books. This year it bought {b} more books. How many books does it have now?",
     "books", "Had {a}, bought {b} more", "Books now = ?"),
    ("a", "On Saturday {a} people visited a book fair in Kolkata, and on Sunday {b} people visited. How many visits were there over the two days?",
     "visits", "Saturday {a}, Sunday {b}", "Visits in all = ?"),
    ("b", "A district in Odisha planted {a} saplings in June and {b} saplings in July. How many saplings did it plant in the two months?",
     "saplings", "June {a}, July {b}", "Saplings in all = ?"),
    ("b", "A dairy in Anand collected {a} litres of milk in one week and {b} litres the next week. How many litres did it collect in the two weeks?",
     "litres", "Week 1: {a}, week 2: {b}", "Litres in all = ?"),
]


def e_sum(rng, k):
    tpl = "ab"[k % 2]
    ctx = rng.choice([c for c in SUMS if c[0] == tpl])
    if tpl == "a":
        a = rng.randrange(21000, 68000)
        b = rng.randrange(4000, 29000)
    else:
        a = rng.randrange(112000, 480000)
        b = rng.randrange(35000, 98000)
    c = a + b
    need(c - b == a, "sum two ways")
    retry_unless(len([p for p in carries(a, b) if p <= 3]) >= 2)
    unit = ctx[2]
    fmt = lambda v: ic(v)
    q = ctx[1].format(a=ic(a), b=ic(b))
    ans = fmt(c)
    wrong = carry_slips(a, b, lambda v: v, fmt) + [
        (fmt(a - b), "This takes away. Both amounts are counted in the total, so add them.", "%d − %d" % (a, b)),
    ]
    # Carry slips first: they are the slips this sum invites.
    wrong = wrong[:2] + wrong[-1:] + wrong[2:-1]
    hints = [
        "Ask yourself whether the total grows or shrinks.",
        "Write %s under %s with the ones lined up, then add from the ones." % (ic(b), ic(a)),
        "A similar one: 15,478 + 6,935 = 22,413. The ones make 13, so write 3 and carry 1.",
    ]
    steps = [
        "Both amounts go together, so add: %s + %s." % (ic(a), ic(b)),
        "Add column by column from the ones, carrying 1 whenever a column makes 10 or more.",
        "%s + %s = %s." % (ic(a), ic(b), ic(c)),
        "So the answer is %s %s." % (ic(c), unit),
    ]
    lo_a, lo_b = int(round(a, -3)), int(round(b, -3))
    beats = [
        B("We have %s and %s more. How many %s are there in all?" % (ic(a), ic(b), unit),
          W("q", ctx[3].format(a=ic(a), b=ic(b)), "given", True), W("q2", ctx[4], label=True)),
        B("Do the two amounts go together, or is one taken from the other?",
          ask=ASK(["add them", "take one from the other", "multiply them"], 0,
                  "Both amounts are counted in the total, so add them.", rot=k)),
        column_beats(a, b, "+"),
        B("%s plus %s is %s." % (ic(a), ic(b), ic(c)), W("ans", "%s + %s = %s" % (ic(a), ic(b), ic(c)), "answer"), MARK("ans", ic(c))),
        B("Check by rounding: %s plus %s is %s, close to our answer." % (ic(lo_a), ic(lo_b), ic(lo_a + lo_b)),
          W("c1", "%s + %s = %s" % (ic(lo_a), ic(lo_b), ic(lo_a + lo_b)))),
        B("And take one amount back off: %s take away %s leaves %s, where we started." % (ic(c), ic(b), ic(a)),
          W("c2", "%s − %s = %s" % (ic(c), ic(b), ic(a)))),
        B("So there are %s %s in all. Line up the places and never lose a carried 1." % (ic(c), unit)),
    ]
    note = "Yes! %s + %s = %s." % (ic(a), ic(b), ic(c))
    return tpl, item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats,
                     key=("sum", a, b))


# ── 2. Take away in a story (Easy) ───────────────────────────────────────────

DIFFS = [
    ("a", "A cricket stadium in Kolkata has {a} seats. For a match, {b} tickets were sold. How many seats were left empty?",
     "seats", "Seats {a}, sold {b}", "Empty seats = ?"),
    ("a", "A school in Jaipur raised ₹{a} for a new library and has spent ₹{b} on books so far. How much money is left?",
     "rupees", "Raised ₹{a}, spent ₹{b}", "Left = ?"),
    ("b", "A factory in Surat made {a} shirts this year and {b} shirts last year. How many more shirts did it make this year?",
     "shirts", "This year {a}, last year {b}", "How many more = ?"),
    ("b", "A town in Kerala had {a} people in 2011. A nearby village had {b} people. How many more people lived in the town?",
     "people", "Town {a}, village {b}", "How many more = ?"),
]


def e_diff(rng, k):
    tpl = "ab"[k % 2]
    ctx = rng.choice([c for c in DIFFS if c[0] == tpl])
    if tpl == "a":
        a = rng.randrange(42000, 90000)
        b = rng.randrange(15000, a - 9000)
    else:
        a = rng.randrange(150000, 600000)
        b = rng.randrange(60000, a - 40000)
    c = a - b
    need(c + b == a, "difference two ways")
    money = ctx[2] == "rupees"
    fmt = (lambda v: "₹" + ic(v)) if money else ic
    slips = borrow_slips(a, b, fmt)
    retry_unless(len(slips) >= 2)
    q = ctx[1].format(a=ic(a), b=ic(b))
    ans = fmt(c)
    wrong = slips[:2] + [(fmt(a + b), "This adds the two amounts. The gap is found by taking the smaller amount from the bigger one.", "%d + %d" % (a, b))] + slips[2:]
    hints = [
        "What is left, or how many more, is found by taking the smaller amount from the bigger one.",
        "Write %s under %s with the ones lined up, and take away from the ones." % (ic(b), ic(a)),
        "A similar one: 52,304 − 18,657 = 33,647. Each time you borrow, make the digit you borrowed from 1 less.",
    ]
    steps = [
        "Take the smaller amount from the bigger one: %s − %s." % (ic(a), ic(b)),
        "Take away column by column from the ones, borrowing where the top digit is too small.",
        "%s − %s = %s." % (ic(a), ic(b), ic(c)),
        "So the answer is %s." % ans,
    ]
    beats = [
        B("We have %s and %s. How big is the gap between them?" % (ic(a), ic(b)),
          W("q", ctx[3].format(a=ic(a), b=ic(b)), "given", True), W("q2", ctx[4], label=True)),
        B("Which sum finds the gap?",
          ask=ASK(["take the smaller from the bigger", "add the two", "take the bigger from the smaller"], 0,
                  "The gap is what is left when the smaller amount is taken from the bigger one.", rot=k)),
        column_beats(a, b, "−"),
        B("%s take away %s is %s." % (ic(a), ic(b), ic(c)), W("ans", "%s − %s = %s" % (ic(a), ic(b), ic(c)), "answer"), MARK("ans", ic(c))),
        B("Check by adding back: %s plus %s is %s, the amount we started with." % (ic(c), ic(b), ic(a)),
          W("c1", "%s + %s = %s" % (ic(c), ic(b), ic(a)))),
        B("So the answer is %s. After every borrow, make the digit you borrowed from 1 less." % ic(c)),
    ]
    note = "Yes! %s − %s = %s." % (ic(a), ic(b), ic(c))
    return tpl, item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats,
                     key=("diff", a, b))


# ── 3. How many more to reach a target (Easy) ────────────────────────────────

def e_target(rng, k):
    target = rng.choice([50000, 75000, 80000, 100000])
    have = rng.randrange(target - 39000, target - 6000)
    retry_unless(have % 1000 >= 150 and have % 100 != 0)
    up = (have // 1000 + 1) * 1000
    part1 = up - have
    part2 = target - up
    gap = part1 + part2
    need(gap == target - have, "counting on two ways")
    name, he, his, _ = person(rng)
    q = ("%s's school in Bhopal wants to collect %s old newspapers for recycling. So far it has collected %s. "
         "How many more newspapers does it need?" % (name, ic(target), ic(have)))
    ans = ic(gap)
    wrong = [
        (ic(part2), "This counts only from %s up to %s and leaves out the climb from %s up to %s." % (ic(up), ic(target), ic(have), ic(up)),
         "%d − %d" % (target, up)),
        (ic(part1), "This is only the climb from %s up to the next thousand. It still has to go on to %s." % (ic(have), ic(target)),
         "%d − %d" % (up, have)),
        (ic(target + have), "This adds the two numbers. The newspapers still needed are the gap, so take away.", "%d + %d" % (target, have)),
    ]
    hints = [
        "The newspapers still needed are the gap between what the school has and its target.",
        "Count on: from %s up to the next thousand, then on to %s." % (ic(have), ic(target)),
        "A similar one: from 27,650 up to 40,000 is 350 to reach 28,000 and 12,000 more, so 12,350.",
    ]
    steps = [
        "From %s up to %s is %s." % (ic(have), ic(up), ic(part1)),
        "From %s up to %s is %s." % (ic(up), ic(target), ic(part2)),
        "Needed = %s + %s = %s." % (ic(part1), ic(part2), ic(gap)),
        "So %s more newspapers are needed." % ans,
    ]
    beats = [
        B("The target is %s and the school has %s. How many more does it need?" % (ic(target), ic(have)),
          W("q", "Target %s, collected %s" % (ic(target), ic(have)), "given", True), W("q2", "Still needed = ?", label=True)),
        B("The gap can be found by counting on. Where is a good first stop?",
          ask=ASK(["the next thousand", "the target", "the nearest ten"], 0,
                  "Stop at the next thousand first: after that the jumps are easy.", rot=k)),
        B("From %s up to %s is %s." % (ic(have), ic(up), ic(part1)), W("s1", "%s + %s = %s" % (ic(have), ic(part1), ic(up)))),
        B("Then from %s up to %s is %s more." % (ic(up), ic(target), ic(part2)), W("s2", "%s + %s = %s" % (ic(up), ic(part2), ic(target)))),
        B("Put the two jumps together: %s plus %s is %s." % (ic(part1), ic(part2), ic(gap)),
          W("ans", "%s + %s = %s" % (ic(part1), ic(part2), ic(gap)), "answer"), MARK("ans", ic(gap))),
        B("Check with one take away: %s take away %s is %s too." % (ic(target), ic(have), ic(gap)),
          W("c1", "%s − %s = %s" % (ic(target), ic(have), ic(gap)))),
        B("So the school needs %s more newspapers. Count on in friendly jumps and add the jumps." % ic(gap)),
    ]
    note = "Yes! %s to reach %s and %s more: %s + %s = %s." % (ic(part1), ic(up), ic(part2), ic(part1), ic(part2), ic(gap))
    return "a", item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats,
                     key=("target", target, have))


# ── 4. Greatest and smallest from digits (Easy) ──────────────────────────────

def e_digits(rng, k):
    ds = rng.sample(range(1, 10), 4) + [0]
    great = int("".join(str(d) for d in sorted(ds, reverse=True)))
    rest = sorted(ds)
    first = min(d for d in ds if d)
    rest.remove(first)
    small = int(str(first) + "".join(str(d) for d in rest))
    lead0 = int("".join(str(d) for d in sorted(ds)))  # the "number" with 0 first: really 4 digits
    c = great - small
    need(len(str(small)) == 5 and len(str(great)) == 5 and small == min(
        int("".join(p)) for p in itertools.permutations("".join(map(str, ds))) if p[0] != "0"), "smallest by search")
    slips = borrow_slips(great, small, ic)
    retry_unless(len(slips) >= 1)
    shown = ", ".join(str(d) for d in rng.sample(ds, 5))
    q = ("Using each of the digits %s exactly once, make the greatest and the smallest 5-digit numbers. "
         "What is their difference?" % shown)
    ans = ic(c)
    wrong = [
        (ic(great - lead0), "This puts 0 first in the smallest number. Then it has only four digits: %s." % ic(lead0),
         "%d − %d" % (great, lead0)),
        (ic(great + small), "This adds the two numbers. The difference is found by taking away.", "%d + %d" % (great, small)),
    ] + slips
    hints = [
        "For the greatest number put the biggest digits in the biggest places. For the smallest, the smallest digits go first.",
        "A 5-digit number cannot start with 0, so the smallest number starts with the smallest digit that is not 0.",
        "A similar one: with 6, 0, 3, 8, 1 the greatest is 86,310 and the smallest is 10,368.",
    ]
    steps = [
        "Greatest: digits from biggest to smallest, %s." % ic(great),
        "Smallest: it cannot start with 0 (%s has only four digits), so it is %s." % (ic(lead0), ic(small)),
        "Difference = %s − %s = %s." % (ic(great), ic(small), ic(c)),
        "So the difference is %s." % ans,
    ]
    beats = [
        B("We have the digits %s. Make the greatest and the smallest 5-digit numbers, then find the difference." % shown,
          W("q", "Digits %s, each used once" % shown, "given", True), W("q2", "Greatest − smallest = ?", label=True)),
        B("For the greatest number the biggest digit goes in the ten thousands place, and so on down: %s." % ic(great),
          W("s1", "Greatest: %s" % ic(great), label=True)),
        B("For the smallest number, which digit can go first?",
          ask=ASK(["%d, the smallest digit that is not 0" % first, "0, the smallest digit", "%d, the biggest digit" % max(ds)], 0,
                  "A 5-digit number cannot start with 0, so the smallest digit that is not 0 goes first.", rot=k),
          ),
        B("So the smallest number is %s, with 0 straight after the first digit." % ic(small), W("s2", "Smallest: %s" % ic(small), label=True)),
        B("%s take away %s is %s." % (ic(great), ic(small), ic(c)),
          W("ans", "%s − %s = %s" % (ic(great), ic(small), ic(c)), "answer"), MARK("ans", ic(c))),
        B("Check by adding back: %s plus %s is %s." % (ic(c), ic(small), ic(great)), W("c1", "%s + %s = %s" % (ic(c), ic(small), ic(great)))),
        B("So the difference is %s. Remember: a number never starts with 0." % ic(c)),
    ]
    note = "Yes! %s − %s = %s." % (ic(great), ic(small), ic(c))
    return "a", item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats,
                     key=("digits", tuple(sorted(ds))))


# ── 5. Change from a payment (Easy) ──────────────────────────────────────────

ITEMS = [("a ceiling fan", "a table lamp"), ("a school bag", "a pair of shoes"), ("a cricket bat", "a helmet"),
         ("a study table", "a chair"), ("a mixer", "an iron")]


def e_change(rng, k):
    pay = rng.choice([10000, 20000])
    x1, x2 = rng.choice(ITEMS)
    p1 = rng.randrange(1200, pay // 2 - 500)
    p2 = rng.randrange(900, pay // 2 - 500)
    total = p1 + p2
    change = pay - total
    need(change == pay - p1 - p2 and change > 0, "change two ways")
    cs = carry_slips(p1, p2, lambda v: pay - v, lambda v: "₹" + ic(v))
    retry_unless(len(cs) >= 1)
    # A carry slip makes the total smaller, so the change comes out bigger: say so.
    cs = [(t, "This forgets to carry 1 into the %s column when adding the prices, so the change comes out %d too big."
           % (PLACE[pl], 10 ** pl), "%d − (%d + %d − %d)" % (pay, p1, p2, 10 ** pl))
          for (t, _n, _c), pl in zip(cs, [q for q in carries(p1, p2) if q <= 3])]
    name, he, his, _ = person(rng)
    q = ("%s buys %s for ₹%s and %s for ₹%s. %s pays with ₹%s. How much change does %s get?"
         % (name, x1, ic(p1), x2, ic(p2), he.capitalize(), ic(pay), he))
    ans = "₹" + ic(change)
    wrong = [
        ("₹" + ic(pay - p1), "This takes off the price of %s only. Both things are paid for." % x1.replace("a ", "the ", 1).replace("an ", "the ", 1), "%d − %d" % (pay, p1)),
        ("₹" + ic(total), "This is what the two things cost together. The change is what is left from ₹%s." % ic(pay), "%d + %d" % (p1, p2)),
    ] + cs
    hints = [
        "First find what the two things cost together, then see what is left from the money paid.",
        "Add ₹%s and ₹%s first." % (ic(p1), ic(p2)),
        "A similar one: ₹3,450 + ₹2,175 = ₹5,625, and ₹10,000 − ₹5,625 = ₹4,375 change.",
    ]
    steps = [
        "Total cost = %s + %s = %s." % (ic(p1), ic(p2), ic(total)),
        "Change = %s − %s = %s." % (ic(pay), ic(total), ic(change)),
        "Check: %s + %s = %s." % (ic(total), ic(change), ic(pay)),
        "So the change is %s." % ans,
    ]
    beats = [
        B("Two things cost %s rupees and %s rupees, and %s pays %s rupees. How much change comes back?" % (ic(p1), ic(p2), he, ic(pay)),
          W("q", "Prices ₹%s and ₹%s, paid ₹%s" % (ic(p1), ic(p2), ic(pay)), "given", True), W("q2", "Change = ?", label=True)),
        B("What do we work out first?",
          ask=ASK(["the total cost", "the change for one thing", "the money paid take away one price"], 0,
                  "Both things are paid for together, so find the total cost first.", rot=k)),
        B("%s plus %s is %s." % (ic(p1), ic(p2), ic(total)), W("s1", "%s + %s = %s" % (ic(p1), ic(p2), ic(total)))),
        B("Now take the total from the money paid: %s take away %s is %s." % (ic(pay), ic(total), ic(change)),
          W("ans", "%s − %s = %s" % (ic(pay), ic(total), ic(change)), "answer"), MARK("ans", ic(change))),
        B("Check: the cost and the change together make the money paid. %s plus %s is %s." % (ic(total), ic(change), ic(pay)),
          W("c1", "%s + %s = %s" % (ic(total), ic(change), ic(pay)))),
        B("So the change is %s rupees. Add the prices first, then take away." % ic(change)),
    ]
    note = "Yes! The two cost ₹%s together, and ₹%s − ₹%s = ₹%s." % (ic(total), ic(pay), ic(total), ic(change))
    return "a", item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats,
                     key=("change", pay, p1, p2))


# ── 6. Estimate by rounding to the nearest thousand (Easy) ───────────────────

def e_estimate(rng, k):
    a = rng.randrange(21000, 79000)
    b = rng.randrange(12000, 49000)
    retry_unless(100 <= a % 1000 <= 900 and 100 <= b % 1000 <= 900)
    # Python rounds halves to even: build the thousand below and above and pick by the hundreds digit.
    def parts(x):
        lo, hi = (x // 1000) * 1000, (x // 1000 + 1) * 1000
        r = hi if digit(x, 2) >= 5 else lo
        return lo, hi, r, (lo if r == hi else hi)
    alo, ahi, ra, oa = parts(a)
    blo, bhi, rb, ob = parts(b)
    est = ra + rb
    exact = a + b
    need(est == parts(a)[2] + parts(b)[2], "estimate two ways")
    retry_unless(exact != est and int(round(exact, -3)) != est)
    q = "Round each number to the nearest thousand, then add to estimate %s + %s. What is the estimate?" % (ic(a), ic(b))
    ans = ic(est)
    way = lambda x, r: "up" if r > x else "down"
    wrong = [
        (ic(exact), "This is the exact sum, not the estimate. Round each number to the nearest thousand first.", "%d + %d" % (a, b)),
        (ic(oa + rb), "This rounds %s %s to %s. Its hundreds digit is %d, so it rounds %s." % (ic(a), way(a, oa), ic(oa), digit(a, 2), way(a, ra)),
         "%d + %d" % (oa, rb)),
        (ic(ra + ob), "This rounds %s %s to %s. Its hundreds digit is %d, so it rounds %s." % (ic(b), way(b, ob), ic(ob), digit(b, 2), way(b, rb)),
         "%d + %d" % (ra, ob)),
        (ic(oa + ob), "This rounds both numbers the other way. Look at each hundreds digit: 5 or more rounds up.", "%d + %d" % (oa, ob)),
    ]
    hints = [
        "Round each number to the nearest thousand first, and only then add.",
        "Look at the hundreds digit of each number: 5 or more rounds up, 4 or less rounds down.",
        "A similar one: 41,380 rounds to 41,000 and 17,650 rounds to 18,000, so the estimate is 59,000.",
    ]
    steps = [
        "%s lies between %s and %s; its hundreds digit is %d, so it rounds to %s." % (ic(a), ic(alo), ic(ahi), digit(a, 2), ic(ra)),
        "%s lies between %s and %s; its hundreds digit is %d, so it rounds to %s." % (ic(b), ic(blo), ic(bhi), digit(b, 2), ic(rb)),
        "Estimate = %s + %s = %s." % (ic(ra), ic(rb), ic(est)),
        "So the estimate is %s." % ans,
    ]
    beats = [
        B("We want a quick estimate of %s plus %s, rounding each number to the nearest thousand." % (ic(a), ic(b)),
          W("q", "Estimate %s + %s (nearest 1,000)" % (ic(a), ic(b)), "given", True), W("q2", "Estimate = ?", label=True)),
        B("%s lies between %s and %s. Which digit tells us which way to round?" % (ic(a), ic(alo), ic(ahi)),
          W("s0", "%s is between %s and %s" % (ic(a), ic(alo), ic(ahi)), label=True),
          ask=ASK(["the hundreds digit", "the ones digit", "the thousands digit"], 0,
                  "To round to the nearest thousand, look at the hundreds digit: 5 or more rounds up.", rot=k)),
        B("Its hundreds digit is %d, so %s rounds to %s." % (digit(a, 2), ic(a), ic(ra)), W("s1", "%s → %s" % (ic(a), ic(ra)), label=True)),
        B("%s has hundreds digit %d, so it rounds to %s." % (ic(b), digit(b, 2), ic(rb)), W("s2", "%s → %s" % (ic(b), ic(rb)), label=True)),
        B("Now add the rounded numbers: %s plus %s is %s." % (ic(ra), ic(rb), ic(est)),
          W("ans", "%s + %s = %s" % (ic(ra), ic(rb), ic(est)), "answer"), MARK("ans", ic(est))),
        B("The exact sum is %s, and the estimate is close to it, so it makes sense." % ic(exact),
          W("c1", "%s + %s = %s" % (ic(a), ic(b), ic(exact)))),
        B("So the estimate is %s. Round first, then add." % ic(est)),
    ]
    note = "Yes! %s rounds to %s and %s to %s, and %s + %s = %s." % (ic(a), ic(ra), ic(b), ic(rb), ic(ra), ic(rb), ic(est))
    return "a", item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats,
                     key=("est", a, b))


# ── 7. A missing digit in a sum (Easy) ───────────────────────────────────────

def e_missing(rng, k):
    tpl = "ab"[k % 2]
    p = 3 if tpl == "a" else 2  # the box sits in the thousands (a) or the hundreds (b)
    a = rng.randrange(21000, 69000)
    b = rng.randrange(12000, 29000)
    total = a + b
    x = digit(a, p)
    y = digit(b, p)
    t = digit(total, p)
    c_in = 1 if p in carries(a, b) else 0
    retry_unless(c_in == 1 and x <= 8 and len(str(total)) == 5)
    kk = (x + y + c_in) // 10
    need(x + y + c_in == t + 10 * kk, "the column adds up")
    need(digit(total - b, p) == x, "missing digit two ways")
    s = str(a)
    i = len(s) - 1 - p
    boxed = s[:i] + "□" + s[i + 1:]
    boxed_c = boxed[:2] + "," + boxed[2:]
    q = "In the sum %s + %s = %s, one digit is hidden by the box. Which digit goes in the box?" % (boxed_c, ic(b), ic(total))
    ans = "%d" % x
    left, right = digit(a, p + 1), digit(a, p - 1)
    wrong = [
        ("%d" % (x + 1), "This forgets the 1 carried into the %s column, so the digit comes out 1 too big." % PLACE[p],
         "10 + %d − %d" % (t, y) if kk else "%d − %d" % (t, y)),
        ("%d" % (right), "This is the %s digit of %s. The box is in the %s place." % (PLACE[p - 1], ic(a), PLACE[p]), "%d" % right),
        ("%d" % (left), "This is the %s digit of %s. The box is in the %s place." % (PLACE[p + 1], ic(a), PLACE[p]), "%d" % left),
    ]
    if t + y <= 9:
        wrong.append(("%d" % (t + y), "This adds %d to the total's %s digit. The box is the missing part, so take away." % (y, PLACE[p]),
                      "%d + %d" % (t, y)))
    hints = [
        "The first number plus %s makes %s. How can you find the first number?" % (ic(b), ic(total)),
        "Take %s from %s, then read the digit in the box's place." % (ic(b), ic(total)),
        "A similar one: if 3□,415 plus 12,300 makes 48,715, then 48,715 − 12,300 = 36,415, so the box is 6.",
    ]
    steps = [
        "The first number = %s − %s = %s." % (ic(total), ic(b), ic(a)),
        "The box is its %s digit." % PLACE[p],
        "Check: %s + %s = %s." % (ic(a), ic(b), ic(total)),
        "So the missing digit is %s." % ans,
    ]
    beats = [
        B("A digit is hidden in the first number. The sum is %s. Which digit is hidden?" % ic(total),
          W("q", "%s + %s = %s" % (boxed_c, ic(b), ic(total)), "given", True), W("q2", "Box = ?", label=True)),
        B("How can we find the whole first number?",
          ask=ASK(["take %s from %s" % (ic(b), ic(total)), "add %s to %s" % (ic(b), ic(total)), "take %s from %s" % (ic(total), ic(b))], 0,
                  "The first number plus %s makes %s, so take %s away from %s." % (ic(b), ic(total), ic(b), ic(total)), rot=k)),
        column_beats(total, b, "−"),
        B("%s take away %s is %s." % (ic(total), ic(b), ic(a)), W("s1", "%s − %s = %s" % (ic(total), ic(b), ic(a)))),
        B("The box is in the %s place, and the %s digit of %s is %d." % (PLACE[p], PLACE[p], ic(a), x),
          W("ans", "Box = %d" % x, "answer", True), MARK("ans", "%d" % x)),
        B("Put it back and add: %s plus %s is %s, just as the sum says." % (ic(a), ic(b), ic(total)),
          W("c1", "%s + %s = %s" % (ic(a), ic(b), ic(total)))),
        B("So the missing digit is %d. Find the whole number first, then read off the digit." % x),
    ]
    note = "Yes! %s − %s = %s, and its %s digit is %d." % (ic(total), ic(b), ic(a), PLACE[p], x)
    return tpl, item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats,
                     key=("miss", a, b, p))


# ── 8. Undo a copying mistake (Easy) ─────────────────────────────────────────

def e_mistake(rng, k):
    tpl = "ab"[k % 2]
    name, he, his, _ = person(rng)
    s = rng.randrange(1200, 8999)
    if tpl == "a":
        got = rng.randrange(14000, 60000)
        start = got + s
        right = start + s
        need(right == got + 2 * s, "mistake undone two ways")
        slips = carry_slips(start, s, lambda v: v, ic)
        retry_unless(len(slips) >= 1)
        q = ("%s had to add %s to a number. By mistake %s took %s away instead and got %s. "
             "What answer should %s have got?" % (name, ic(s), he, ic(s), ic(got), he))
        wrong = [
            (ic(start), "This is the number %s started with. %s still has to add %s to it." % (name, he.capitalize(), ic(s)),
             "%d + %d" % (got, s)),
            (ic(got - s), "This takes %s away once more. The mistake was taking away, so undo it by adding." % ic(s), "%d − %d" % (got, s)),
        ] + [(t, n.replace("This forgets", "This forgets, in the last step,"), c) for t, n, c in slips]
        undo, redo = ("plus", "plus")
        s1 = "%s + %s = %s" % (ic(got), ic(s), ic(start))
        a2 = "%s + %s = %s" % (ic(start), ic(s), ic(right))
        ask_choices = ["%s + %s" % (ic(got), ic(s)), "%s − %s" % (ic(got), ic(s)), "%s + %s + %s" % (ic(got), ic(s), ic(s))]
        if_not = "%s took %s away to get %s, so adding it back undoes the mistake." % (name, ic(s), ic(got))
        hints = [
            "First undo the mistake to find the number %s started with." % name,
            "%s took %s away, so add %s back to %s." % (name, ic(s), ic(s), ic(got)),
            "A similar one: meant to add 500 but took it away and got 2,000. The number was 2,500, so the answer is 3,000.",
        ]
        check = ("%s − %s = %s" % (ic(right), ic(got), ic(2 * s)), "%s + %s = %s" % (ic(s), ic(s), ic(2 * s)))
    else:
        got = rng.randrange(24000, 70000)
        start = got - s
        right = start - s
        need(right == got - 2 * s and right > 0, "mistake undone two ways")
        slips = borrow_slips(start, s, ic, pre="")
        retry_unless(len(slips) >= 1)
        q = ("%s had to take %s away from a number. By mistake %s added %s instead and got %s. "
             "What answer should %s have got?" % (name, ic(s), he, ic(s), ic(got), he))
        wrong = [
            (ic(start), "This is the number %s started with. %s still has to take %s away from it." % (name, he.capitalize(), ic(s)),
             "%d − %d" % (got, s)),
            (ic(got + s), "This adds %s once more. The mistake was adding, so undo it by taking away." % ic(s), "%d + %d" % (got, s)),
        ] + [(t, n.replace("This borrows", "In the last step this borrows"), c) for t, n, c in slips]
        undo, redo = ("take away", "take away")
        s1 = "%s − %s = %s" % (ic(got), ic(s), ic(start))
        a2 = "%s − %s = %s" % (ic(start), ic(s), ic(right))
        ask_choices = ["%s − %s" % (ic(got), ic(s)), "%s + %s" % (ic(got), ic(s)), "%s − %s − %s" % (ic(got), ic(s), ic(s))]
        if_not = "%s added %s to get %s, so taking it away undoes the mistake." % (name, ic(s), ic(got))
        hints = [
            "First undo the mistake to find the number %s started with." % name,
            "%s added %s, so take %s away from %s." % (name, ic(s), ic(s), ic(got)),
            "A similar one: meant to take away 400 but added it and got 3,000. The number was 2,600, so the answer is 2,200.",
        ]
        check = ("%s − %s = %s" % (ic(got), ic(right), ic(2 * s)), "%s + %s = %s" % (ic(s), ic(s), ic(2 * s)))
    ans = ic(right)
    steps = [
        "Undo the mistake: %s, the number %s started with." % (s1, name),
        "Do what %s should have done: %s." % (name, a2),
        "Check: %s, which is %s." % (check[0], check[1]),
        "So the answer should be %s." % ans,
    ]
    beats = [
        B("%s made a mistake with %s and got %s. What should the answer be?" % (name, ic(s), ic(got)),
          W("q", "Got %s by mistake (%s)" % (ic(got), "took away %s" % ic(s) if tpl == "a" else "added %s" % ic(s)), "given", True),
          W("q2", "Answer it should be = ?", label=True)),
        B("First we need the number %s started with. Which sum undoes the mistake?" % name,
          ask=ASK(ask_choices, 0, if_not, rot=k)),
        B("%s %s %s is %s. That is the starting number." % (ic(got), undo, ic(s), ic(start)), W("s1", s1)),
        B("Now do what %s should have done: %s %s %s is %s." % (name, ic(start), redo, ic(s), ic(right)),
          W("ans", a2, "answer"), MARK("ans", ic(right))),
        B("Check: the two answers should differ by two lots of %s, which is %s." % (ic(s), ic(2 * s)),
          W("c1", check[0]), W("c2", check[1])),
        B("So the answer should be %s. Undo the mistake first, then do the sum that was asked for." % ic(right)),
    ]
    note = "Yes! The number was %s, and %s." % (ic(start), a2)
    return tpl, item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats,
                     key=("mistake", tpl, s, got))


TYPES = [
    ("add-in-a-story", "Easy", 2, e_sum),
    ("take-away-in-a-story", "Easy", 2, e_diff),
    ("how-many-more-to-a-target", "Easy", 1, e_target),
    ("greatest-and-smallest", "Easy", 1, e_digits),
    ("change-from-a-payment", "Easy", 1, e_change),
    ("estimate-by-rounding", "Easy", 1, e_estimate),
    ("missing-digit", "Easy", 2, e_missing),
    ("undo-a-mistake", "Easy", 2, e_mistake),
]
