"""Grade 5 Integers: exam-level Medium and Hard questions (round two, G5C), computed here.

Temperatures, lifts, a savings card, number-line moves and midpoints, signs of products,
order of operations with negatives, powers of minus one, patterns going below zero and quiz
scores with marks taken off, in Indian contexts.

Each type function draws clean numbers, computes the answer with exact integer arithmetic,
builds each wrong choice as a slip (text, note, calc): `calc` is the slip's arithmetic with
the question's numbers, and the build recomputes it from the string (examlib.strict_problems).
The answer is re-derived a second way and asserted with need().

The lessons follow the shapes the expressions board serves for integers: a chain of moves
("−14 + 9 = −5", then "−5 − 6 = −11", each line starting where the last one ended), the gap
through zero ("13 + 31 = 44" with the check "31 − (−13) = 44"), or an expression worked one
operation per line. Negatives are printed with the true minus sign.
"""
import examlib
from examlib import ASK, B, MARK, W, Retry, need, person, retry_unless

NODE = "gr5_integers"


def item(**kw):
    """examlib.item, but a wrong choice whose note happens to share a number with the answer
    (the kind-note rule forbids that) means new numbers are drawn, not a failed build."""
    it = examlib.item(**kw)
    for w in it["wrong"]:
        if w[0].strip().lower() != it["ans"].strip().lower() and examlib.note_problems(w[1], it["ans"], False):
            raise Retry()
    return it

COLD = ["Leh", "Dras", "Kargil", "Gulmarg", "Tawang", "Kaza", "Sonamarg", "Keylong"]
WARM = ["Jaisalmer", "Chennai", "Nagpur", "Barmer", "Kochi", "Vijayawada", "Bhubaneswar", "Jodhpur"]


def sg(x):
    """An integer as printed: −7 with the true minus sign, or 7."""
    x = int(x)
    return "−%d" % -x if x < 0 else "%d" % x


def pr(x):
    """A negative in brackets, (−7), as it is written inside a sum; a positive as it is."""
    return "(%s)" % sg(x) if x < 0 else sg(x)


def say(x):
    """An integer as the teacher says it: 'minus 7' or '7'."""
    x = int(x)
    return "minus %d" % -x if x < 0 else "%d" % x


def deg(x):
    return "%s°C" % sg(x)


def move(a, b):
    """The line for moving from a by b (b may be negative: a fall)."""
    return "%s %s %d = %s" % (sg(a), "+" if b >= 0 else "−", abs(b), sg(a + b))


# ── 1. Temperature rises and falls (Medium) ──────────────────────────────────

def m_temp_change(rng, k):
    tpl = "ab"[k % 2]
    city = rng.choice(COLD)
    t0 = -rng.choice(range(5, 19))
    up = rng.choice(range(6, 20))
    down = rng.choice(range(4, 15))
    if tpl == "a":
        m1, m2 = up, -down
        q = ("At 6 am in %s the temperature was %s. By noon it had risen by %d°C, and by 10 pm it had fallen by %d°C "
             "from the noon reading. What was the temperature at 10 pm?" % (city, deg(t0), up, down))
        words = ("rises %d, then falls %d" % (up, down))
    else:
        m1, m2 = -down, up
        q = ("At 9 pm in %s the temperature was %s. By 4 am it had fallen by %d°C, and by noon the next day it had risen "
             "by %d°C from the 4 am reading. What was the temperature at noon?" % (city, deg(t0), down, up))
        words = ("falls %d, then rises %d" % (down, up))
    t1 = t0 + m1
    t2 = t1 + m2
    need(t2 == t0 + up - down, "temperature two ways")
    retry_unless(t2 != 0 and t1 != 0)
    ans = deg(t2)
    op1 = "+" if m1 > 0 else "−"
    op2 = "+" if m2 > 0 else "−"
    wrong = [
        (deg(-t0 + m1 + m2), "This starts at %d above zero. The first reading was %d below zero." % (-t0, -t0),
         "%d %s %d %s %d" % (-t0, op1, abs(m1), op2, abs(m2))),
        (deg(t0 - m1 - m2), "This turns both changes round. A rise goes up the thermometer and a fall goes down.",
         "%s %s %d %s %d" % (sg(t0), "−" if m1 > 0 else "+", abs(m1), "−" if m2 > 0 else "+", abs(m2))),
        (deg(t1), "This is the reading after the first change only. The temperature changed once more after that.",
         "%s %s %d" % (sg(t0), op1, abs(m1))),
        (deg(t0 + up + down), "This lets the fall go up as well. A fall takes the temperature down.",
         "%s + %d + %d" % (sg(t0), up, down)),
    ]
    hints = [
        "Start at the first reading and move up for a rise and down for a fall, one change at a time.",
        "The first change starts from %s. Work out that reading before the second change." % deg(t0),
        "A similar one: −8°C rises by 11°C to 3°C, then falls by 5°C to −2°C.",
    ]
    steps = [
        "Start at %s." % deg(t0),
        "First change: %s, so %s." % (move(t0, m1), deg(t1)),
        "Second change: %s." % move(t1, m2),
        "So the temperature was %s." % ans,
    ]
    beats = [
        B("In %s it is %s degrees. Then it %s degrees. Where does it end up?" % (city, say(t0), words),
          W("q", "%s: %s, %s" % (city, deg(t0), words), "given", True), W("q2", "Last reading = ?", label=True)),
        B("Start at %s. Which sum gives the reading after the first change?" % say(t0),
          ask=ASK(["%s %s %d" % (sg(t0), op1, abs(m1)), "%s %s %d" % (sg(t0), "−" if m1 > 0 else "+", abs(m1)),
                   "%d %s %d" % (-t0, op1, abs(m1))], 0,
                  "A rise moves up the thermometer, so add. A fall moves down, so take away. Keep the minus on the start.", rot=k)),
        B("%s %s %d is %s." % (say(t0).capitalize(), "plus" if m1 > 0 else "minus", abs(m1), say(t1)),
          W("s1", move(t0, m1))),
        B("Now the second change starts from %s: %s %s %d is %s." % (say(t1), say(t1), "plus" if m2 > 0 else "minus", abs(m2), say(t2)),
          W("ans", move(t1, m2), "answer"), MARK("ans", sg(t2))),
        B("Check by going back: %s %s %d is %s, and %s %s %d is %s, where we started." % (
            say(t2), "minus" if m2 > 0 else "plus", abs(m2), say(t1), say(t1), "minus" if m1 > 0 else "plus", abs(m1), say(t0)),
          W("c1", move(t2, -m2)), W("c2", move(t1, -m1))),
        B("So the last reading is %s degrees. Move one change at a time, and keep the sign of the start." % say(t2)),
    ]
    note = "Yes! %s, then %s, so the reading is %s." % (move(t0, m1), move(t1, m2), ans)
    return tpl, item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats,
                     key=("tc", city, t0, up, down, tpl))


# ── 2. How many degrees apart (Medium) ───────────────────────────────────────

def m_temp_gap(rng, k):
    tpl = "ab"[k % 2]
    c1 = rng.choice(COLD)
    if tpl == "a":
        lo = -rng.choice(range(6, 22))
        hi = rng.choice(range(18, 40))
        c2 = rng.choice(WARM)
        gap = hi - lo
        retry_unless(gap <= 40)  # the number-line strip counts in ones up to 40 marks
        need(gap == -lo + hi, "gap through zero two ways")
        q = ("On a January afternoon the temperature in %s was %s and in %s it was %s. How many degrees warmer was %s than %s?"
             % (c1, deg(lo), c2, deg(hi), c2, c1))
        ans = "%d°C" % gap
        wrong = [
            ("%d°C" % (hi + lo), "This takes %d from %d, as if %s were %d above zero. From %s you climb %d just to reach zero."
             % (-lo, hi, c1, -lo, deg(lo), -lo), "%d − %d" % (hi, -lo)),
            ("%d°C" % hi, "This measures only from zero up to %s. %s is below zero, so add the climb up to zero too." % (c2, c1), "%d" % hi),
            ("%d°C" % (-lo), "This measures only from %s up to zero. %s is still %d degrees above zero." % (c1, c2, hi), "%d" % (-lo)),
        ]
        retry_unless(hi + lo > 0)
        hints = [
            "Picture a thermometer. Climb from %s up to zero, then on up to %s." % (deg(lo), deg(hi)),
            "From %s up to 0°C is %d degrees. How far is it from 0°C up to %s?" % (deg(lo), -lo, deg(hi)),
            "A similar one: from −5°C up to 0°C is 5 degrees and from 0°C up to 12°C is 12 more, so they are 17 degrees apart.",
        ]
        steps = [
            "From %s up to 0°C is %d degrees." % (deg(lo), -lo),
            "From 0°C up to %s is %d degrees." % (deg(hi), hi),
            "Difference = %d + %d = %d, which is %s − (%s) = %d." % (-lo, hi, gap, sg(hi), sg(lo), gap),
            "So %s was %s warmer." % (c2, ans),
        ]
        beats = [
            B("%s is %s degrees and %s is %d degrees. How many degrees warmer is %s?" % (c1, say(lo), c2, hi, c2),
              W("q", "%s %s, %s %s" % (c1, deg(lo), c2, deg(hi)), "given", True), W("q2", "Difference = ?", label=True)),
            B("One is below zero and one is above. Where is it easiest to break the climb?",
              ask=ASK(["at zero", "at %d" % hi, "at %d" % (-lo)], 0, "Zero sits between them, so climb to zero first, then on.", rot=k)),
            B("From %s up to 0 is %d degrees, and from 0 up to %d is %d more. %d plus %d is %d." % (say(lo), -lo, hi, hi, -lo, hi, gap),
              W("s1", "%d + %d = %d" % (-lo, hi, gap))),
            B("So %s is %d degrees warmer." % (c2, gap), W("ans", "Difference = %s" % ans, "answer", True), MARK("ans", "%d" % gap)),
            B("Check with a take away: %d minus %s is %d plus %d, which is %d." % (hi, say(lo), hi, -lo, gap),
              W("c1", "%s − (%s) = %d" % (sg(hi), sg(lo), gap))),
            B("The slip is to take %d from %d. Below zero, the climb up to zero adds on. They are %d degrees apart." % (-lo, hi, gap)),
        ]
        note = "Yes! %d degrees up to zero and %d more: %d + %d = %d." % (-lo, hi, -lo, hi, gap)
        key = ("ga", c1, c2, lo, hi)
    else:
        a = -rng.choice(range(2, 12))
        b = -rng.choice(range(12, 30))
        c2 = rng.choice([c for c in COLD if c != c1])
        gap = a - b
        need(gap == -b - (-a), "gap below zero two ways")
        q = ("One winter night the temperature in %s was %s and in %s it was %s. How many degrees colder was %s than %s?"
             % (c1, deg(a), c2, deg(b), c2, c1))
        ans = "%d°C" % gap
        wrong = [
            ("%d°C" % (-a - b), "This adds %d and %d. Both places are below zero, so the gap is the difference between them." % (-a, -b),
             "%d + %d" % (-a, -b)),
            ("%d°C" % (-b), "This measures from %s all the way up to zero. %s is already %d degrees below zero." % (c2, c1, -a), "%d" % (-b)),
            ("%d°C" % (-a), "This is how far %s is below zero, not the gap between the two places." % c1, "%d" % (-a)),
        ]
        hints = [
            "Both places are below zero. Picture them on a thermometer: which is lower, and by how much?",
            "%s is %d degrees below zero and %s is %d degrees below zero. Find the gap between %d and %d." % (c1, -a, c2, -b, -a, -b),
            "A similar one: −3°C and −10°C are 10 − 3 = 7 degrees apart.",
        ]
        steps = [
            "%s is %d degrees below zero and %s is %d degrees below zero." % (c1, -a, c2, -b),
            "Difference = %d − %d = %d." % (-b, -a, gap),
            "Check: %s − (%s) = %d." % (sg(a), sg(b), gap),
            "So %s was %s colder." % (c2, ans),
        ]
        beats = [
            B("%s is %s degrees and %s is %s degrees. How many degrees colder is %s?" % (c1, say(a), c2, say(b), c2),
              W("q", "%s %s, %s %s" % (c1, deg(a), c2, deg(b)), "given", True), W("q2", "Difference = ?", label=True)),
            B("Both are below zero. Do we add %d and %d, or find the gap between them?" % (-a, -b),
              ask=ASK(["find the gap", "add them"], 0, "They are on the same side of zero, so the distance is the difference.", rot=k)),
            B("%s is %d below zero and %s is %d below zero. %d minus %d is %d." % (c1, -a, c2, -b, -b, -a, gap),
              W("s1", "%d − %d = %d" % (-b, -a, gap))),
            B("So %s is %d degrees colder." % (c2, gap), W("ans", "Difference = %s" % ans, "answer", True), MARK("ans", "%d" % gap)),
            B("Check by climbing: from %s up %d degrees, %s plus %d is %s." % (say(b), gap, say(b), gap, say(a)),
              W("c1", move(b, gap))),
            B("So on the same side of zero, take the smaller distance from the bigger one. The gap is %d degrees." % gap),
        ]
        note = "Yes! %d − %d = %d, because both places are below zero." % (-b, -a, gap)
        key = ("gb", c1, c2, a, b)
    return tpl, item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=key)


# ── 3. A lift between floors (Medium) ────────────────────────────────────────

def chain_beats(given1, given2, start, moves, ask_text, if_not, k, tail_say):
    """A lesson that walks a start through its moves, one line per move, the last line the answer."""
    beats = [B(given1, W("q", given2[0], "given", True), W("q2", given2[1], label=True))]
    m0 = moves[0]
    beats.append(B(ask_text, ask=ASK(["%s %s %d" % (sg(start), "+" if m0 > 0 else "−", abs(m0)),
                                      "%s %s %d" % (sg(start), "−" if m0 > 0 else "+", abs(m0)),
                                      "%s %s %d" % (sg(-start), "+" if m0 > 0 else "−", abs(m0))], 0, if_not, rot=k)))
    pos = start
    lines = []
    for i, m in enumerate(moves):
        new = pos + m
        last = i == len(moves) - 1
        ops = [W("ans" if last else "m%d" % i, move(pos, m), "answer" if last else None)]
        if last:
            ops.append(MARK("ans", sg(new)))
        beats.append(B("%s %s %d is %s." % (say(pos).capitalize(), "plus" if m > 0 else "minus", abs(m), say(new)), *ops))
        lines.append((pos, m, new))
        pos = new
    # Undo the last two moves as the check.
    (p1, m1, n1), (p2, m2, n2) = lines[-2], lines[-1]
    beats.append(B("Check by going back: %s %s %d is %s, and %s %s %d is %s." % (
        say(n2), "minus" if m2 > 0 else "plus", abs(m2), say(p2), say(p2), "minus" if m1 > 0 else "plus", abs(m1), say(p1)),
        W("c1", move(n2, -m2)), W("c2", move(p2, -m1))))
    beats.append(B(tail_say))
    return beats, pos


def m_lift(rng, k):
    tpl = "ab"[k % 2]
    name, he, his, him = person(rng)
    place = rng.choice(["a mall in Pune", "a hospital in Lucknow", "an office in Gurugram", "a metro station in Delhi"])
    if tpl == "a":
        start = rng.choice(range(3, 10))
        moves = [-rng.choice(range(start + 2, start + 8)), rng.choice(range(2, 6)), -rng.choice(range(3, 8))]
    else:
        start = -rng.choice(range(1, 4))
        moves = [rng.choice(range(6, 12)), -rng.choice(range(4, 9)), -rng.choice(range(4, 9))]
    end = start + sum(moves)
    retry_unless(end != 0 and all(m != 0 for m in moves) and len({abs(m) for m in moves}) == 3)
    need(end == ((start + moves[0]) + moves[1]) + moves[2], "lift two ways")
    words = ", then ".join("%s %d floor%s" % ("up" if m > 0 else "down", abs(m), "" if abs(m) == 1 else "s") for m in moves)
    q = ("In %s the ground floor is numbered 0, the floors above are 1, 2, 3, … and the basement floors are −1, −2, −3, … "
         "%s gets into the lift at floor %s. The lift goes %s. At which floor does it stop?" % (place, name, sg(start), words))
    ans = sg(end)
    s = lambda m: ("+" if m > 0 else "−")  # noqa: E731
    flip = lambda m: ("−" if m > 0 else "+")  # noqa: E731
    wrong = [
        (sg(start - sum(moves)), "This turns every trip round: up and down are swapped. Going down makes the floor number smaller.",
         "%s %s %d %s %d %s %d" % (sg(start), flip(moves[0]), abs(moves[0]), flip(moves[1]), abs(moves[1]), flip(moves[2]), abs(moves[2]))),
        (sg(start + moves[0] + moves[1]), "This stops before the last trip. The lift moved once more after that.",
         "%s %s %d %s %d" % (sg(start), s(moves[0]), abs(moves[0]), s(moves[1]), abs(moves[1]))),
        (sg(start - sum(abs(m) for m in moves)), "This takes every trip as going down. One of the trips went up.",
         "%s − %d − %d − %d" % (sg(start), abs(moves[0]), abs(moves[1]), abs(moves[2]))),
        (sg(start + sum(abs(m) for m in moves)), "This takes every trip as going up. Going down makes the floor number smaller.",
         "%s + %d + %d + %d" % (sg(start), abs(moves[0]), abs(moves[1]), abs(moves[2]))),
    ]
    hints = [
        "Think of the floors as a number line standing up: up adds, down takes away.",
        "Start at floor %s and do the trips in order: first %s %d." % (sg(start), "up" if moves[0] > 0 else "down", abs(moves[0])),
        "A similar one: from floor 2, down 5 floors is floor −3, then up 1 floor is floor −2.",
    ]
    pos = start
    steps = []
    for m in moves:
        steps.append("%s." % move(pos, m))
        pos += m
    steps.append("So the lift stops at floor %s." % ans)
    beats, got = chain_beats(
        "%s starts at floor %s. The lift goes %s. Where does it stop?" % (name, say(start), words),
        ("Start %s: %s" % (sg(start), ", ".join("%s%d" % ("+" if m > 0 else "−", abs(m)) for m in moves)), "Last floor = ?"),
        start, moves, "The floors are a number line standing up. Which sum is the first trip?",
        "Up adds floors and down takes them away, and the start keeps its sign.", k,
        "So the lift stops at floor %s. Below the ground floor the numbers carry a minus sign." % say(end))
    need(got == end, "lift lesson")
    note = "Yes! Doing the trips in order from floor %s ends at floor %s." % (sg(start), ans)
    return tpl, item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats,
                     key=("lift", start) + tuple(moves))


# ── 4. A savings card that goes below zero (Medium) ──────────────────────────

def m_card(rng, k):
    tpl = "ab"[k % 2]
    name, he, his, him = person(rng)
    bal = rng.choice(range(12, 40)) * 10
    spend = bal + rng.choice(range(8, 35)) * 10
    thing = rng.choice(["a cricket bat", "a school bag", "a pair of shoes", "a geometry box and books", "a bicycle bell and lock"])
    low = bal - spend
    intro = ("%s's savings-club card shows ₹%d. %s spends ₹%d on %s, borrowing the rest from the club, so %s card now shows a "
             "negative amount." % (name, bal, cap(he), spend, thing, his))
    if tpl == "a":
        retry_unless(bal % 50 == 0 and spend % 50 == 0)  # every value lands on a mark of the strip
        pay = -low + rng.choice(range(1, 5)) * 50
        end = low + pay
        need(end == bal - spend + pay, "card two ways")
        q = intro + " Then %s pays in ₹%d. What does %s card show now?" % (he, pay, his)
        ans = "₹%d" % end
        wrong = [
            ("₹%d" % (spend - bal + pay), "This takes the card's money away from the price, back to front. Start from the ₹%d on the card and take the spending away." % bal,
             "%d − %d + %d" % (spend, bal, pay)),
            ("₹%d" % (bal + spend + pay), "This adds the spending. Money spent is taken off the card.", "%d + %d + %d" % (bal, spend, pay)),
            ("₹%d" % (bal + pay), "This leaves out what was spent.", "%d + %d" % (bal, pay)),
        ]
        hints = [
            "Spending takes money off the card and paying in adds it back. The card can go below zero.",
            "First find the card after spending: %d − %d. It is below zero." % (bal, spend),
            "A similar one: a card at ₹100 spends ₹160 and shows −₹60. Paying in ₹90 brings it to ₹30.",
        ]
        steps = [
            "After spending: %d − %d = %s." % (bal, spend, sg(low)),
            "After paying in: %s + %d = %d." % (sg(low), pay, end),
            "So the card shows %s." % ans,
        ]
        beats = [
            B("%s's card shows %d rupees. %s spends %d rupees, then pays in %d rupees. What does the card show?" % (name, bal, cap(he), spend, pay),
              W("q", "Card ₹%d, spends ₹%d, pays in ₹%d" % (bal, spend, pay), "given", True), W("q2", "Card now = ?", label=True)),
            B("Spending %d is more than the %d on the card. Which sum gives the card after spending?" % (spend, bal),
              ask=ASK(["%d − %d" % (bal, spend), "%d − %d" % (spend, bal), "%d + %d" % (bal, spend)], 0,
                      "Start from what the card shows and take the spending away. It goes below zero.", rot=k)),
            B("%d minus %d goes below zero: it is %s. The card owes the club %d rupees." % (bal, spend, say(low), -low),
              W("s1", move(bal, -spend))),
            B("Then %s pays in %d: %s plus %d is %d." % (he, pay, say(low), pay, end),
              W("ans", move(low, pay), "answer"), MARK("ans", "%d" % end)),
            B("Check by going back: %d minus %d is %s, and %s plus %d is %d, where it started." % (end, pay, say(low), say(low), spend, bal),
              W("c1", move(end, -pay)), W("c2", move(low, spend))),
            B("So the card shows %d rupees. Below zero means owing; paying in climbs back up." % end),
        ]
        note = "Yes! %d − %d = %s, and %s + %d = %d." % (bal, spend, sg(low), sg(low), pay, end)
        key = ("carda", bal, spend, pay)
    else:
        target = rng.choice(range(5, 25)) * 10
        pay = target - low
        need(pay == target + spend - bal, "pay-in two ways")
        q = intro + " How much must %s pay in so that the card shows ₹%d?" % (he, target)
        ans = "₹%d" % pay
        wrong = [
            ("₹%d" % (-low), "This only brings the card back to zero. It must climb on up to ₹%d." % target, "%d − %d" % (spend, bal)),
            ("₹%d" % (-low - target), "This takes ₹%d away from the debt instead of adding it on." % target, "%d − %d − %d" % (spend, bal, target)),
            ("₹%d" % (target + spend), "This forgets the ₹%d the card had before the spending." % bal, "%d + %d" % (target, spend)),
        ]
        retry_unless(-low - target > 0)
        hints = [
            "First find what the card shows after spending. It is below zero.",
            "From below zero, climb up to zero, then on up to ₹%d." % target,
            "A similar one: a card at −₹40 needs ₹40 to reach zero and ₹25 more to reach ₹25, so ₹65 in all.",
        ]
        steps = [
            "After spending: %d − %d = %s." % (bal, spend, sg(low)),
            "To reach 0 needs ₹%d, and to reach ₹%d needs ₹%d more." % (-low, target, target),
            "Pay in = %d + %d = %d, which is %d − (%s) = %d." % (-low, target, pay, target, sg(low), pay),
            "So %s must pay in %s." % (he, ans),
        ]
        beats = [
            B("%s's card shows %d rupees. %s spends %d rupees. How much must %s pay in to make the card show %d rupees?" % (name, bal, cap(he), spend, he, target),
              W("q", "Card ₹%d, spends ₹%d, wants ₹%d" % (bal, spend, target), "given", True), W("q2", "Pay in = ?", label=True)),
            B("First the card after spending: %d minus %d goes below zero, to %s." % (bal, spend, say(low)),
              W("s1", move(bal, -spend))),
            B("From %s, where should the climb stop first?" % say(low),
              ask=ASK(["at zero", "at %d" % target, "at %d" % spend], 0, "Below zero, climb to zero first, then on.", rot=k)),
            B("From %s up to 0 is %d rupees, and from 0 up to %d is %d more. %d plus %d is %d." % (say(low), -low, target, target, -low, target, pay),
              W("s2", "%d + %d = %d" % (-low, target, pay))),
            B("So %s must pay in %d rupees." % (he, pay), W("ans", "Pay in = %s" % ans, "answer", True), MARK("ans", "%d" % pay)),
            B("Check: %s plus %d is %d. The card shows %d." % (say(low), pay, target, target), W("c1", move(low, pay))),
            B("So to climb out from below zero, add the debt and then the amount wanted on top."),
        ]
        note = "Yes! The card is at %s, so it needs %d + %d = ₹%d." % (sg(low), -low, target, pay)
        key = ("cardb", bal, spend, target)
    return tpl, item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=key)


def cap(s):
    return s[:1].upper() + s[1:]


# ── 5. Moves on a number line (Medium) ───────────────────────────────────────

def m_line_moves(rng, k):
    a = -rng.choice(range(5, 16))
    r = rng.choice(range(8, 20))
    l = rng.choice(range(4, 15))
    b = a + r
    c = b - l
    retry_unless(c != 0 and b != 0 and r != l and (b > 0 or c < 0))
    need(c == a + (r - l), "line moves two ways")
    q = ("On a number line, point A is at %s. Point B is %d units to the right of A, and point C is %d units to the left of B. "
         "At which number is C?" % (sg(a), r, l))
    ans = sg(c)
    wrong = [
        (sg(-a + r - l), "This starts A at %d. A is at %s, to the left of zero." % (-a, sg(a)), "%d + %d − %d" % (-a, r, l)),
        (sg(a - r + l), "This moves left for B and right for C. To the right adds and to the left takes away.", "%s − %d + %d" % (sg(a), r, l)),
        (sg(b), "This is where B is. C is %d units to the left of B." % l, "%s + %d" % (sg(a), r)),
        (sg(a - l), "This measures C from A. C is measured from B.", "%s − %d" % (sg(a), l)),
    ]
    hints = [
        "Moving right adds and moving left takes away. Find B first, then C from B.",
        "B is at %s + %d." % (sg(a), r),
        "A similar one: from −6, 10 to the right is 4, and then 7 to the left is −3.",
    ]
    steps = ["B = %s." % move(a, r), "C = %s." % move(b, -l), "So C is at %s." % ans]
    beats, got = chain_beats(
        "Point A is at %s. B is %d to the right of A, and C is %d to the left of B. Where is C?" % (say(a), r, l),
        ("A at %s, B = A + %d, C = B − %d" % (sg(a), r, l), "C = ?"),
        a, [r, -l], "To find B, which sum do we need?", "Right means add, and A keeps its minus sign.", k,
        "So C is at %s. Right adds, left takes away, and each point is measured from the one named." % say(c))
    need(got == c, "line lesson")
    note = "Yes! B is at %s, and %d to the left of it is %s." % (sg(b), l, ans)
    return "a", item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=("line", a, r, l))


# ── 6. The sign of a product (Medium) ────────────────────────────────────────

def m_product(rng, k):
    tpl = "ab"[k % 2]
    nums = [rng.choice(range(2, 7)) for _ in range(4)]
    retry_unless(len(set(nums)) >= 3)
    if tpl == "a":
        signs = [-1, 1, -1, -1]
    else:
        signs = [1, -1, -1, -1]
    f = [s * x for s, x in zip(signs, nums)]
    prod = f[0] * f[1] * f[2] * f[3]
    mag = nums[0] * nums[1] * nums[2] * nums[3]
    need(prod == -mag, "three minus signs make a minus")
    expr = " × ".join(pr(x) for x in f)
    q = "What is the value of %s?" % expr
    ans = sg(prod)
    p3 = f[0] * f[1] * f[2]
    neg_only = [x for x in f if x < 0]
    wrong = [
        (sg(mag), "This leaves the sign off. There are three minus signs: two make a plus, and the third makes it minus again.",
         " × ".join(str(x) for x in nums)),
        (sg(p3), "This leaves out the last factor.", " × ".join(pr(x) for x in f[:3])),
        (sg(neg_only[0] * neg_only[1] * neg_only[2]), "This multiplies only the numbers with minus signs and leaves out the other one.",
         " × ".join(pr(x) for x in neg_only)),
        (sg(sum(f)), "This adds the numbers. The signs mean times.", " + ".join(pr(x) for x in f)),
    ]
    retry_unless(p3 != prod)
    hints = [
        "Work out the size first, then count the minus signs to get the sign.",
        "Two minus signs multiply to a plus. What does a third minus sign do?",
        "A similar one: (−2) × 3 × (−1) = 6, because two minus signs make a plus.",
    ]
    r1 = f[0] * f[1]
    r2 = r1 * f[2]
    steps = [
        "%s × %s = %s." % (pr(f[0]), pr(f[1]), sg(r1)),
        "%s × %s = %s." % (pr(r1), pr(f[2]), sg(r2)),
        "%s × %s = %s." % (pr(r2), pr(f[3]), sg(prod)),
        "So the value is %s." % ans,
    ]
    beats = [
        B("We multiply four numbers, and three of them are negative.", W("q", expr, "given"), W("q2", "Value = ?", label=True)),
        B("Work left to right. %s times %s is %s." % (say(f[0]).capitalize(), say(f[1]), say(r1)),
          W("s1", "%s × %s = %s" % (pr(f[0]), pr(f[1]), sg(r1)))),
        B("Next, times %s. Is the result positive or negative?" % say(f[2]),
          ask=ASK(["positive", "negative"], 0 if r2 > 0 else 1,
                  "A minus times a minus is a plus, and a minus times a plus is a minus.", rot=k)),
        B("%s times %s is %s." % (say(r1).capitalize(), say(f[2]), say(r2)), W("s2", "%s × %s = %s" % (pr(r1), pr(f[2]), sg(r2)))),
        B("Last, times %s: %s times %s is %s." % (say(f[3]), say(r2), say(f[3]), say(prod)),
          W("ans", "%s × %s = %s" % (pr(r2), pr(f[3]), sg(prod)), "answer"), MARK("ans", sg(prod))),
        B("Check with the sign rule: the sizes multiply to %d, and three minus signs leave one minus over. So %s." % (mag, say(prod)),
          W("c1", "%s = %d" % (" × ".join(str(x) for x in nums), mag))),
        B("So the value is %s. Count the minus signs: an odd number of them makes the answer negative." % say(prod)),
    ]
    note = "Yes! The sizes make %d, and three minus signs make the answer negative: %s." % (mag, ans)
    return tpl, item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=("prod",) + tuple(f))


# ── 7. Order of operations with negatives (Hard) ─────────────────────────────

def h_bodmas(rng, k):
    a = -rng.choice(range(2, 10))
    b = rng.choice(range(2, 9))
    d = rng.choice(range(2, 7))
    c = -d * rng.choice(range(2, 9))
    e = rng.choice(range(3, 20))
    p = a * b          # negative
    qd = c // d        # negative, exact
    need(c % d == 0 and qd * d == c, "exact division")
    r1 = p - qd
    val = r1 + e
    need(val == a * b - c // d + e, "bodmas two ways")
    retry_unless(val != 0 and r1 != 0 and -qd != b)
    expr = "%s × %d − %s ÷ %d + %d" % (pr(a), b, pr(c), d, e)
    q = "Work out: %s" % expr
    ans = sg(val)
    # Left to right, ignoring the order of operations.
    ltr = None
    t = a * b - c
    if t % d == 0:
        ltr = t // d + e
    wrong = [
        (sg(p + qd + e), "This takes %s ÷ %d away as if it were positive. Taking away a negative adds." % (pr(c), d),
         "%s − %d ÷ %d + %d" % (pr(p), -c, d, e)),
        (sg(-p - qd + e), "This drops the minus sign of %s at the start. A negative times a positive is negative." % sg(a),
         "%d × %d − %s ÷ %d + %d" % (-a, b, pr(c), d, e)),
        (sg(p - qd - e), "This takes away the %d at the end. It is added." % e, "%s × %d − %s ÷ %d − %d" % (pr(a), b, pr(c), d, e)),
    ]
    if ltr is not None and ltr not in (val,):
        wrong.insert(1, (sg(ltr), "This works from left to right. Times and divide come before take away.",
                         "(%s × %d − %s) ÷ %d + %d" % (pr(a), b, pr(c), d, e)))
    hints = [
        "Times and divide first, then add and take away from left to right. Watch every minus sign.",
        "%s × %d is negative, and %s ÷ %d is negative too. Taking away a negative number adds." % (pr(a), b, pr(c), d),
        "A similar one: (−2) × 5 − (−8) ÷ 4 + 3 = −10 + 2 + 3 = −5.",
    ]
    steps = [
        "%s × %d = %s and %s ÷ %d = %s." % (pr(a), b, sg(p), pr(c), d, sg(qd)),
        "%s − (%s) = %s + %d = %s." % (sg(p), sg(qd), sg(p), -qd, sg(r1)),
        "%s + %d = %s." % (sg(r1), e, sg(val)),
        "So the value is %s." % ans,
    ]
    line1 = "%s − %s ÷ %d + %d" % (sg(p), pr(c), d, e)
    line2 = "%s − %s + %d" % (sg(p), pr(qd), e)
    beats = [
        B("Times, divide, add and take away, with negative numbers. Let us take it one job at a time.",
          W("q", expr, "given"), W("q2", "Value = ?", label=True)),
        B("Which job comes first?",
          ask=ASK(["%s × %d" % (pr(a), b), "%d + %d" % (d, e), "%d − %s" % (b, pr(c))], 0,
                  "Times and divide come before add and take away, starting from the left.", rot=k)),
        B("%s times %d is %s: a negative times a positive is negative." % (say(a).capitalize(), b, say(p)), W("l1", line1)),
        B("Next the divide: %s divided by %d is %s." % (say(c), d, say(qd)), W("l2", line2)),
        B("Taking away %s is the same as adding %d. %s minus %s is %s." % (say(qd), -qd, say(p).capitalize(), say(qd), say(r1)),
          W("l3", "%s − %s = %s" % (sg(p), pr(qd), sg(r1)))),
        B("Last, add %d: %s plus %d is %s." % (e, say(r1), e, say(val)),
          W("ans", "%s + %d = %s" % (sg(r1), e, sg(val)), "answer"), MARK("ans", sg(val))),
        B("Check by undoing: %s minus %d is %s, back where we were." % (say(val), e, say(r1)),
          W("c1", "%s − %d = %s" % (sg(val), e, sg(r1)))),
        B("So the value is %s. Times and divide first, and remember that taking away a negative adds." % say(val)),
    ]
    note = "Yes! %s − (%s) + %d = %s + %d + %d = %s." % (sg(p), sg(qd), e, sg(p), -qd, e, ans)
    return "a", item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=("bod", a, b, c, d, e))


# ── 8. Halfway between two points (Hard) ─────────────────────────────────────

def h_midpoint(rng, k):
    tpl = "ab"[k % 2]
    lo = -rng.choice(range(7, 30))
    hi = rng.choice(range(3, 24))
    gap = hi - lo
    retry_unless(gap % 2 == 0 and -lo != hi)
    half = gap // 2
    mid = lo + half
    need(mid * 2 == lo + hi and hi - half == mid, "midpoint two ways")
    retry_unless(mid != 0 and abs(mid) != half)
    if tpl == "a":
        q = ("On a number line an ant is at %s and a beetle is at %d. A grain of sugar lies exactly halfway between them. "
             "At which number is the sugar?" % (sg(lo), hi))
        who = ("ant", "beetle")
    else:
        q = ("A diver is %d m below the surface of a lake, which we write as %s, and a kingfisher sits on a branch %d m above "
             "the surface, at %d. A fish swims exactly halfway between them. At which number is the fish?" % (-lo, sg(lo), hi, hi))
        who = ("diver", "kingfisher")
    ans = sg(mid)
    # Slips, each with its own arithmetic.
    wrong = [
        (sg(half), "This is half the gap: how far the halfway point is from each end, not the point itself.", "(%d + %d) ÷ 2" % (-lo, hi)),
        (sg((-lo - hi) // 2), "This treats %s as %d. It is below zero, so the gap between them is bigger." % (sg(lo), -lo),
         "(%d − %d) ÷ 2" % (-lo, hi)),
        (sg(-half), "This goes %d from zero. The halfway point is %d from the %s at %s." % (half, half, who[0], sg(lo)),
         "0 − (%d + %d) ÷ 2" % (-lo, hi)),
    ]
    retry_unless((-lo - hi) % 2 == 0)
    hints = [
        "Find the gap between them first, then go half of it from one end.",
        "From %s up to 0 is %d, and from 0 up to %d is %d more." % (sg(lo), -lo, hi, hi),
        "A similar one: −6 and 10 are 16 apart. Half of 16 is 8, and −6 + 8 = 2.",
    ]
    steps = [
        "Gap = %d + %d = %d." % (-lo, hi, gap),
        "Half the gap = %d ÷ 2 = %d." % (gap, half),
        "Halfway point = %s + %d = %s." % (sg(lo), half, sg(mid)),
        "So it is at %s." % ans,
    ]
    beats = [
        B("The %s is at %s and the %s is at %d. We want the point exactly halfway between them." % (who[0], say(lo), who[1], hi),
          W("q", "%s at %s, %s at %d" % (cap(who[0]), sg(lo), who[1], hi), "given", True), W("q2", "Halfway point = ?", label=True)),
        B("First, how far apart are they? From %s up to 0 is %d, and from 0 up to %d is %d more. %d plus %d is %d." % (
            say(lo), -lo, hi, hi, -lo, hi, gap), W("s1", "%d + %d = %d" % (-lo, hi, gap))),
        B("The halfway point is half of that from each end: %d divided by 2 is %d." % (gap, half), W("s2", "%d ÷ 2 = %d" % (gap, half))),
        B("Careful: %d is a distance, not the point. Where do we go %d from?" % (half, half),
          ask=ASK(["from %s" % sg(lo), "from 0", "from %d" % gap], 0, "The distance is measured from one of the two ends.", rot=k)),
        B("%s plus %d is %s." % (say(lo).capitalize(), half, say(mid)),
          W("ans", "%s + %d = %s" % (sg(lo), half, sg(mid)), "answer"), MARK("ans", sg(mid))),
        B("Check from the other end: %d minus %d is %s too." % (hi, half, say(mid)), W("c1", "%d − %d = %s" % (hi, half, sg(mid)))),
        B("So the halfway point is %s. Find the gap, halve it, and step that far from one end." % say(mid)),
    ]
    note = "Yes! They are %d apart, half of that is %d, and %s + %d = %s." % (gap, half, sg(lo), half, ans)
    return tpl, item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=("mid", lo, hi))


# ── 9. Copies of minus one (Hard) ────────────────────────────────────────────

def h_minus_one(rng, k):
    names = rng.sample(["Tara", "Sameer", "Lina", "Dev", "Gauri", "Imran", "Kavya"], 3 if k % 2 == 0 else 4)
    counts = rng.sample(range(13, 50), len(names))
    vals = [1 if c % 2 == 0 else -1 for c in counts]
    retry_unless(0 < sum(1 for v in vals if v > 0) < len(vals))
    total = sum(vals)
    evens = sum(1 for v in vals if v > 0)
    need(total == evens - (len(vals) - evens), "minus one two ways")
    parts = ["%s %d copies" % (nm, c) for nm, c in zip(names, counts)]
    q = ("Three friends each multiply copies of −1 together: %s and %s. What is the total of all their answers?"
         % (", ".join(parts[:-1]), parts[-1]))
    if len(parts) != 3:
        q = q.replace("Three", "Four" if len(parts) == 4 else str(len(parts)))
    ans = sg(total)
    wrong = [
        (sg(-sum(counts)), "This adds the copies as if each were minus one added on. The copies are multiplied, and that only flips the sign.",
         " − ".join(["0"] + [str(c) for c in counts])),
        (sg(len(vals)), "This makes every answer plus one. An odd number of copies multiplies to minus one.",
         " + ".join(["1"] * len(vals))),
        (sg(-len(vals)), "This makes every answer minus one. An even number of copies multiplies to plus one.",
         " − ".join(["0"] + ["1"] * len(vals))),
    ]
    hints = [
        "Try small cases: two copies of −1 multiply to 1, three copies to −1. What decides the sign?",
        "An even number of copies pairs up completely; an odd number leaves one −1 over.",
        "A similar one: 6 copies of −1 make 1 and 9 copies make −1, so the total of those two is 0.",
    ]
    parts = []
    for nm, c, v in zip(names, counts, vals):
        parts.append("%d is %s, so %s" % (c, "even" if v > 0 else "odd", sg(v)))
    steps = [
        "An even number of copies of −1 makes 1; an odd number makes −1.",
        "; ".join(parts) + ".",
        "Total = %s = %s." % (" + ".join(pr(v) for v in vals), sg(total)),
        "So the total is %s." % ans,
    ]
    retry_unless(len(steps[1]) <= 250)
    tot_line = "%s = %s" % (" + ".join(pr(v) for v in vals), sg(total))
    beats = [
        B("%s each multiply copies of minus 1 together. We add up their answers." % ", ".join(names),
          W("q", ", ".join("%s %d" % (nm, c) for nm, c in zip(names, counts)) + " copies of −1", "given", True),
          W("q2", "Total = ?", label=True)),
        B("Start small. Two copies: minus 1 times minus 1 is 1. Three copies flips back to minus 1.",
          W("s1", "(−1) × (−1) = 1"), W("s2", "(−1) × (−1) × (−1) = −1")),
        B("Every pair of minus ones makes 1. So what do an odd number of copies make?",
          ask=ASK(["−1", "1", "0"], 0, "An odd number leaves one minus 1 over after the pairs.", rot=k)),
        B("Now sort each person's copies into even or odd.",
          W("s3", ", ".join("%d %s" % (c, "even" if v > 0 else "odd") for c, v in zip(counts, vals)), label=True)),
        B("Even gives 1 and odd gives minus 1. Add them up.", W("ans", tot_line, "answer"), MARK("ans", "= %s" % sg(total))),
        B("Check: %d of them make 1 and %d make minus 1, so the total is %s." % (evens, len(vals) - evens, say(total))),
        B("The slip is to add the copies. Multiplying by minus 1 only flips the sign. The total is %s." % say(total)),
    ]
    note = "Yes! Even counts give 1 and odd counts give −1, and %s = %s." % (" + ".join(pr(v) for v in vals), ans)
    return "ab"[k % 2], item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats,
                             key=("m1",) + tuple(counts))


# ── 10. A pattern that goes below zero (Hard) ────────────────────────────────

def h_pattern(rng, k):
    tpl = "ab"[k % 2]
    d = rng.choice([3, 4, 5, 6, 7, 8])
    a = rng.choice(range(d + 2, 4 * d + 1))
    if tpl == "a":
        n = rng.choice(range(8, 15))
        term = a - (n - 1) * d
        retry_unless(term < -5 and (n - 1) * d <= 35)  # the strip, counting in ones, holds the whole walk
        need(term == a - d * n + d, "nth term two ways")
        shown = [a - i * d for i in range(4)]
        q = "The pattern %s, … goes down by the same amount each time. What is its %s term?" % (", ".join(sg(x) for x in shown), ordinal(n))
        ans = sg(term)
        wrong = [
            (sg(a - n * d), "This uses %d jumps. From the 1st term to the %s there are %d jumps." % (n, ordinal(n), n - 1), "%d − %d × %d" % (a, n, d)),
            (sg(-term), "This drops the minus sign. After it passes zero the pattern keeps going down.", "%d × %d − %d" % (n - 1, d, a)),
            (sg(a - (n - 2) * d), "This stops one term too early: %d jumps reach the %s term." % (n - 2, ordinal(n - 1)), "%d − %d × %d" % (a, n - 2, d)),
        ]
        hints = [
            "Find how much the pattern goes down each time, then count the jumps to the term you want.",
            "From the 1st term to the %s term there are %d − 1 jumps." % (ordinal(n), n),
            "A similar one: 10, 7, 4, … goes down by 3, so the 6th term is 10 − 5 × 3 = −5.",
        ]
        steps = [
            "It goes down by %d each time: %d − %d = %d." % (d, shown[0], shown[1], d),
            "Jumps to the %s term = %d − 1 = %d, so it goes down %d × %d = %d." % (ordinal(n), n, n - 1, n - 1, d, (n - 1) * d),
            "%s term = %d − %d = %s." % (cap(ordinal(n)), a, (n - 1) * d, sg(term)),
            "So the %s term is %s." % (ordinal(n), ans),
        ]
        beats = [
            B("The pattern goes %s, and on down by the same amount. We want its %s term." % (", ".join(say(x) for x in shown), ordinal(n)),
              W("q", ", ".join(sg(x) for x in shown) + ", …", "given", True), W("q2", "%s term = ?" % cap(ordinal(n)), label=True)),
            B("How much does it go down each time? %d minus %d is %d." % (shown[0], shown[1], d), W("s1", "%d − %d = %d" % (shown[0], shown[1], d))),
            B("How many jumps from the 1st term to the %s?" % ordinal(n),
              ask=ASK(["%d jumps" % (n - 1), "%d jumps" % n, "%d jumps" % (n + 1)], 0,
                      "From the 1st to the 2nd is one jump, so to the %s it is one fewer than %d." % (ordinal(n), n), rot=k)),
            B("%d minus 1 is %d jumps, each of %d: %d times %d is %d." % (n, n - 1, d, n - 1, d, (n - 1) * d),
              W("s2", "%d − 1 = %d" % (n, n - 1)), W("s3", "%d × %d = %d" % (n - 1, d, (n - 1) * d))),
            B("Start at %d and go down %d. That passes zero: %d minus %d is %s." % (a, (n - 1) * d, a, (n - 1) * d, say(term)),
              W("ans", "%d − %d = %s" % (a, (n - 1) * d, sg(term)), "answer"), MARK("ans", sg(term))),
            B("Check: %s plus %d is %d, back to the first term." % (say(term), (n - 1) * d, a),
              W("c1", "%s + %d = %d" % (sg(term), (n - 1) * d, a))),
            B("So the %s term is %s. Count the jumps, one fewer than the term number." % (ordinal(n), say(term))),
        ]
        note = "Yes! %d jumps of %d take %d down to %s." % (n - 1, d, a, ans)
        key = ("pa", a, d, n)
    else:
        # Which term is the first one below a level?
        lvl = -rng.choice(range(10, 28))
        # first n with a - (n-1) d < lvl
        n = (a - lvl) // d + 2
        term = a - (n - 1) * d
        prev = term + d
        need(term < lvl <= prev, "first term below the level")
        retry_unless(prev != lvl and term >= -35)
        shown = [a - i * d for i in range(4)]
        q = ("The pattern %s, … goes down by the same amount each time. Which term is the first one less than %s?"
             % (", ".join(sg(x) for x in shown), sg(lvl)))
        ans = "the %s term" % ordinal(n)
        ntext = lambda m: "the %s term" % ordinal(m)  # noqa: E731
        wrong = [
            (ntext(n - 1), "This is the last term that is not less than %s. It is %s." % (sg(lvl), sg(prev)), "%d − 1" % n),
            (ntext(n + 1), "This counts one term too many. The term before it is already less than %s." % sg(lvl), "%d + 1" % n),
            (ntext(n - 2), "This counts jumps instead of terms and then stops short.", "%d − 2" % n),
        ]
        hints = [
            "Find how much the pattern goes down each time, then how many jumps it takes to get below %s." % sg(lvl),
            "From %d, count how far it is to %s, and how many jumps of %d that needs." % (a, sg(lvl), d),
            "A similar one: 9, 5, 1, … goes down by 4. The terms are 9, 5, 1, −3, −7, so the first one less than −5 is the 5th term.",
        ]
        steps = [
            "It goes down by %d each time: %d − %d = %d." % (d, shown[0], shown[1], d),
            "The %s term is %d − %d × %d = %s." % (ordinal(n - 1), a, n - 2, d, sg(prev)),
            "The %s term is %s − %d = %s, which is less than %s." % (ordinal(n), sg(prev), d, sg(term), sg(lvl)),
            "So the first term less than %s is the %s term." % (sg(lvl), ordinal(n)),
        ]
        beats = [
            B("The pattern goes %s, and on down. Which term is the first one less than %s?" % (", ".join(say(x) for x in shown), say(lvl)),
              W("q", ", ".join(sg(x) for x in shown) + ", …", "given", True), W("q2", "First term < %s = ?" % sg(lvl), label=True)),
            B("It goes down by %d each time." % d, W("s1", "%d − %d = %d" % (shown[0], shown[1], d))),
            B("The %s term is %d jumps of %d below %d: %d times %d is %d, and %d minus %d is %s." % (
                ordinal(n - 1), n - 2, d, a, n - 2, d, (n - 2) * d, a, (n - 2) * d, say(prev)),
              W("s2l", "%s term: %d jumps from %d" % (cap(ordinal(n - 1)), n - 2, a), label=True),
              W("s2", "%d × %d = %d" % (n - 2, d, (n - 2) * d)), W("s3", "%d − %d = %s" % (a, (n - 2) * d, sg(prev)))),
            B("Is %s less than %s?" % (say(prev), say(lvl)),
              ask=ASK(["not yet", "yes"], 0, "%s is nearer to zero than %s, so it is greater." % (cap(say(prev)), say(lvl)), rot=k)),
            B("One more jump: %s minus %d is %s. That is less than %s." % (say(prev), d, say(term), say(lvl)),
              W("s4", "%s − %d = %s" % (sg(prev), d, sg(term)))),
            B("So it is the %s term." % ordinal(n), W("ans", "First term less than %s: the %s term" % (sg(lvl), ordinal(n)), "answer", True),
              MARK("ans", ordinal(n))),
            B("Careful with negatives: less than %s means further below zero. The first term past it is the %s." % (say(lvl), ordinal(n))),
        ]
        note = "Yes! The %s term is %s, not yet less than %s, and the %s term is %s." % (ordinal(n - 1), sg(prev), sg(lvl), ordinal(n), sg(term))
        key = ("pb", a, d, lvl)
    return tpl, item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=key)


def ordinal(n):
    suf = "th" if 10 <= n % 100 <= 20 else {1: "st", 2: "nd", 3: "rd"}.get(n % 10, "th")
    return "%d%s" % (n, suf)


# ── 11. A quiz with marks taken off (Hard) ───────────────────────────────────

def h_quiz(rng, k):
    plus = rng.choice([3, 4, 5])
    minus = rng.choice([1, 2])
    n = rng.choice(range(20, 41))
    right = rng.choice(range(n // 2, n - 3))
    miss = n - right
    score = plus * right - minus * miss
    need((score + minus * n) % (plus + minus) == 0 and (score + minus * n) // (plus + minus) == right, "quiz two ways")
    name, he, his, him = person(rng)
    q = ("In a quiz each right answer earns %d marks and each answer that is not right loses %d mark%s. %s answered all %d "
         "questions and scored %d marks. How many answers were right?" % (plus, minus, "" if minus == 1 else "s", name, n, score))
    ans = "%d" % right
    wrong = [("%d" % miss, "This is the number of answers that were not right. The question asks for the right ones.",
              "(%d × %d − %d) ÷ (%d + %d)" % (n, plus, score, plus, minus))]
    if score % plus == 0:
        wrong.append(("%d" % (score // plus), "This shares the score at %d marks each and forgets the marks that were lost." % plus,
                      "%d ÷ %d" % (score, plus)))
    if (n * plus - score) % plus == 0:
        wrong.append(("%d" % (n - (n * plus - score) // plus), "This takes each miss as costing %d marks. It costs %d: the %d not earned and the %d lost." % (
            plus, plus + minus, plus, minus), "%d − (%d × %d − %d) ÷ %d" % (n, n, plus, score, plus)))
    short = n * plus - score
    if short % minus == 0 and short // minus < n:
        wrong.append(("%d" % (n - short // minus), "This counts each miss as costing only the %d mark%s lost. A miss also loses the %d marks it would have earned." % (
            minus, "" if minus == 1 else "s", plus), "%d − (%d × %d − %d) ÷ %d" % (n, n, plus, score, minus)))
    hints = [
        "Imagine every answer were right. How far short of that full score is %d?" % score,
        "Each answer that is not right costs %d + %d marks compared with a right one." % (plus, minus),
        "A similar one: +3 and −1 on 10 questions with a score of 22. Full marks is 30, short by 8, and each miss costs 4, so 2 misses and 8 right.",
    ]
    full = n * plus
    steps = [
        "All right would score %d × %d = %d." % (n, plus, full),
        "Short by %d − %d = %d, and each miss costs %d + %d = %d." % (full, score, short, plus, minus, plus + minus),
        "Misses = %d ÷ %d = %d, so right = %d − %d = %d." % (short, plus + minus, miss, n, miss, right),
        "Check: %d × %d − %d × %d = %d − %d = %d." % (right, plus, miss, minus, right * plus, miss * minus, score),
        "So %d answers were right." % right,
    ]
    beats = [
        B("Right answers earn %d, others lose %d. %s answered all %d and scored %d. How many were right?" % (plus, minus, name, n, score),
          W("q", "Right +%d, not right −%d, %d questions, score %d" % (plus, minus, n, score), "given", True),
          W("q2", "Right answers = ?", label=True)),
        B("Imagine all %d were right: %d times %d is %d marks." % (n, n, plus, full), W("s1", "%d × %d = %d" % (n, plus, full))),
        B("%s scored %d, so %s is short by %d minus %d, which is %d." % (name, score, he, full, score, short),
          W("s2", "%d − %d = %d" % (full, score, short))),
        B("Change one right answer into one that is not right. How much does the score drop?",
          ask=ASK(["%d marks" % (plus + minus), "%d marks" % plus, "%d mark%s" % (minus, "" if minus == 1 else "s")], 0,
                  "It loses the %d it would have earned and the %d taken off." % (plus, minus), rot=k)),
        B("%d plus %d is %d a miss. %d divided by %d is %d misses." % (plus, minus, plus + minus, short, plus + minus, miss),
          W("s3", "%d + %d = %d" % (plus, minus, plus + minus)), W("s4", "%d ÷ %d = %d" % (short, plus + minus, miss))),
        B("Careful: %d is the misses. Right answers: %d minus %d is %d." % (miss, n, miss, right),
          W("ans", "%d − %d = %d" % (n, miss, right), "answer"), MARK("ans", "= %d" % right)),
        B("Check: %d right earn %d times %d, which is %d. %d misses lose %d times %d, which is %d. %d minus %d is %d." % (
            right, right, plus, right * plus, miss, miss, minus, miss * minus, right * plus, miss * minus, score),
          W("c1", "%d × %d = %d" % (right, plus, right * plus)), W("c2", "%d × %d = %d" % (miss, minus, miss * minus)),
          W("c3", "%d − %d = %d" % (right * plus, miss * minus, score))),
        B("So %d answers were right. Start from full marks and see what each miss really costs." % right),
    ]
    note = "Yes! %d right earn %d and %d misses lose %d, and %d − %d = %d." % (right, right * plus, miss, miss * minus, right * plus, miss * minus, score)
    return "ab"[k % 2], item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats,
                             key=("quiz", plus, minus, n, score))


# (type id, difficulty, how many, function)
TYPES = [
    ("temperature-change", "Medium", 4, m_temp_change),
    ("temperature-gap", "Medium", 4, m_temp_gap),
    ("lift-floors", "Medium", 3, m_lift),
    ("savings-card", "Medium", 3, m_card),
    ("number-line-moves", "Medium", 3, m_line_moves),
    ("sign-of-a-product", "Medium", 3, m_product),
    ("order-of-operations", "Hard", 4, h_bodmas),
    ("halfway-point", "Hard", 3, h_midpoint),
    ("copies-of-minus-one", "Hard", 2, h_minus_one),
    ("pattern-below-zero", "Hard", 3, h_pattern),
    ("quiz-marks-off", "Hard", 3, h_quiz),
]
