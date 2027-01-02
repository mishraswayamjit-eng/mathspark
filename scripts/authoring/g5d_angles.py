"""Grade 5 Angles & Lines: Easy questions (the Easy round, G5D), computed here.

Types: the third angle on a straight line, the fourth angle round a point, the two obtuse angles
where two lines cross, the smaller angle between clock hands at 8 or 10 o'clock, a clockwise
turn on the eight-point compass, and the angle at the centre made by some of a circle's equal
slices. Each is one step or a simple two-step in a story, on the Grade 5 syllabus (the round-two
Medium questions put a letter in these shapes, or chain complements and supplements; these do
not).

Each type function draws clean numbers, computes the answer exactly, derives it a second,
independent way and asserts with need() that the two agree, and builds each wrong choice as a
slip (text, note, calc): `calc` is the slip's arithmetic written with the question's numbers,
recomputed from the string by the build (examlib.strict_problems).
"""
import re
from fractions import Fraction as F

from examlib import ASK, B, MARK, W, Retry, n, need, person, retry_unless
from examlib import item as _item

NODE = "gr5_angles"

_NUM = re.compile(r"\d+(?:[.,/]\d+)*")


def _nums(s):
    return {x.replace(",", "") for x in _NUM.findall(s)}


def item(*, q, ans, wrong, **kw):
    """examlib.item, keeping only slips whose note never names a number of the answer."""
    a = _nums(ans)
    seen, kept = {ans}, []
    for w in wrong:
        if w[0] in seen or (_nums(w[1]) & a):
            continue
        seen.add(w[0])
        kept.append(w)
    if len(kept) < 3:
        raise Retry()
    return _item(q=q, ans=ans, wrong=kept, **kw)


def deg(x):
    """'40°'. A value that is not a whole, positive number means these numbers do not suit: draw again."""
    x = F(x)
    if x.denominator != 1 or x <= 0:
        raise Retry()
    return "%s°" % n(x)


# ── 1. The third angle on a straight line (Easy) ─────────────────────────────

def e_line(rng, k):
    tpl = "ab"[k % 2]
    p = rng.randrange(25, 100)
    q_ = rng.randrange(25, 100)
    retry_unless(p != q_ and p % 10 and q_ % 10 and 100 <= p + q_ <= 160)
    s = p + q_
    ans = 180 - s
    need((180 - p) - q_ == ans and ans + p + q_ == 180, "third angle two ways")
    if tpl == "a":
        q = ("Two rays start from the same point on a straight line and split the angle on one side of the line "
             "into three angles. Two of these angles are %d° and %d°. What is the third angle?" % (p, q_))
    else:
        name, he, _his, _ = person(rng)
        q = ("%s draws a straight road on a map. From one point on the road, two paths go off on the same side, "
             "making three angles side by side along the road. Two of them are %d° and %d°. What is the third angle?"
             % (name, p, q_))
    wrong = [
        (deg(360 - s), "This takes the two angles from 360°. Angles side by side on a straight line add up to 180°, not 360°.",
         "360 − %d − %d" % (p, q_)),
        (deg(s), "This adds the two angles you know. The third angle is what is left when that total is taken from 180°.",
         "%d + %d" % (p, q_)),
        (deg(180 - p), "This takes away only %d°. Both known angles must come off 180°." % p, "180 − %d" % p),
        (deg(180 - q_), "This takes away only %d°. Both known angles must come off 180°." % q_, "180 − %d" % q_),
    ]
    hints = [
        "Angles that sit side by side on a straight line add up to 180°.",
        "Add %d° and %d° first, then take the total away from 180°." % (p, q_),
        "A similar one: 35° and 85° on a straight line leave 180 − 120 = 60° for the third angle.",
    ]
    steps = [
        "Angles side by side on a straight line add up to 180°.",
        "The two known angles make %d + %d = %d°." % (p, q_, s),
        "The third angle = 180 − %d = %d°." % (s, ans),
        "So the third angle is %d°." % ans,
    ]
    beats = [
        B("Three angles sit side by side on a straight line. We know two of them, %d and %d degrees. What is the third?" % (p, q_),
          W("q", "On a straight line: %d°, %d° and ?" % (p, q_), "given", True), W("q2", "Third angle = ?", label=True)),
        B("What do angles side by side on a straight line add up to?",
          ask=ASK(["180°", "90°", "360°"], 0, "A straight line is a half turn, which is 180 degrees.", rot=k)),
        B("First put together the two angles we know: %d plus %d is %d." % (p, q_, s), W("s1", "%d + %d = %d" % (p, q_, s))),
        B("The third angle is what is left of 180: 180 minus %d is %d." % (s, ans),
          W("s2", "180 − %d = %d" % (s, ans)), W("ans", "Third angle = %s" % deg(ans), "answer", True), MARK("ans", deg(ans))),
        B("Check: all three together should make 180. %d plus %d plus %d is 180." % (p, q_, ans),
          W("c1", "%d + %d + %d = 180" % (p, q_, ans))),
        B("So the third angle is %d degrees. On a straight line, take the known angles from 180." % ans),
    ]
    note = "Yes! The two known angles make %d°, and 180 − %d = %d°." % (s, s, ans)
    return tpl, item(q=q, ans=deg(ans), ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats,
                     key=("line", p, q_))


# ── 2. The fourth angle round a point (Easy) ─────────────────────────────────

def e_point(rng, k):
    tpl = "ab"[k % 2]
    a = rng.randrange(45, 150)
    b = rng.randrange(45, 150)
    c = rng.randrange(45, 150)
    t = a + b + c
    retry_unless(len({a, b, c}) == 3 and 220 <= t <= 315)
    ans = 360 - t
    retry_unless(ans not in (a, b, c) and ans >= 45)
    need(((360 - a) - b) - c == ans and ans + t == 360, "fourth angle two ways")
    if tpl == "a":
        q = ("Four straight paths meet at the centre of a park. Going round, the angles between neighbouring paths "
             "are %d°, %d°, %d° and one more angle. What is that fourth angle?" % (a, b, c))
    else:
        name, he, _his, _ = person(rng)
        q = ("%s draws four rays from one point. Three of the angles between neighbouring rays are %d°, %d° and %d°. "
             "What is the fourth angle?" % (name, a, b, c))
    wrong = [
        (deg(t), "This adds the three angles you know. The fourth angle is what is left of the full turn, 360°.",
         "%d + %d + %d" % (a, b, c)),
        (deg(360 - a - b), "This takes away only %d° and %d°. All three known angles must come off 360°." % (a, b),
         "360 − %d − %d" % (a, b)),
        (deg(360 - b - c), "This takes away only %d° and %d°. All three known angles must come off 360°." % (b, c),
         "360 − %d − %d" % (b, c)),
        (deg(360 - a - c), "This takes away only %d° and %d°. All three known angles must come off 360°." % (a, c),
         "360 − %d − %d" % (a, c)),
    ]
    hints = [
        "The angles all the way round a point add up to 360°, one full turn.",
        "Add %d°, %d° and %d°, then take the total away from 360°." % (a, b, c),
        "A similar one: 100°, 120° and 90° round a point leave 360 − 310 = 50° for the fourth angle.",
    ]
    steps = [
        "Angles all the way round a point add up to 360°.",
        "The three known angles make %d + %d + %d = %d°." % (a, b, c, t),
        "The fourth angle = 360 − %d = %d°." % (t, ans),
        "So the fourth angle is %d°." % ans,
    ]
    beats = [
        B("Four angles go all the way round one point. Three of them are %d, %d and %d degrees. What is the fourth?" % (a, b, c),
          W("q", "Round a point: %d°, %d°, %d° and ?" % (a, b, c), "given", True), W("q2", "Fourth angle = ?", label=True)),
        B("What do the angles all the way round a point add up to?",
          ask=ASK(["360°", "180°", "90°"], 0, "Going all the way round a point is one full turn, 360 degrees.", rot=k)),
        B("Put together the three angles we know: %d plus %d plus %d is %d." % (a, b, c, t),
          W("s1", "%d + %d + %d = %d" % (a, b, c, t))),
        B("The fourth angle is what is left of 360: 360 minus %d is %d." % (t, ans),
          W("s2", "360 − %d = %d" % (t, ans)), W("ans", "Fourth angle = %s" % deg(ans), "answer", True), MARK("ans", deg(ans))),
        B("Check: all four together should make 360. %d plus %d is 360." % (t, ans), W("c1", "%d + %d = 360" % (t, ans))),
        B("So the fourth angle is %d degrees. Round a point, take the known angles from 360." % ans),
    ]
    note = "Yes! The three known angles make %d°, and 360 − %d = %d°." % (t, t, ans)
    return tpl, item(q=q, ans=deg(ans), ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats,
                     key=("point", a, b, c))


# ── 3. The two obtuse angles where two lines cross (Easy) ────────────────────

def e_cross(rng, k):
    tpl = "ab"[k % 2]
    x = rng.randrange(25, 86)
    retry_unless(x != 45 and x != 60)
    ob = 180 - x
    ans = ob + ob
    need(ans == 360 - 2 * x, "two obtuse angles two ways")
    if tpl == "a":
        q = ("Two straight roads cross each other. One of the four angles at the crossing is %d°. "
             "What is the sum of the two obtuse angles at the crossing?" % x)
    else:
        name, he, _his, _ = person(rng)
        q = ("%s makes an X with two straight sticks. One of the four angles between the sticks is %d°. "
             "What is the sum of the two obtuse angles between the sticks?" % (name, x))
    wrong = [
        (deg(ob), "This is one obtuse angle. There are two of them, opposite each other, and they are equal.",
         "180 − %d" % x),
        (deg(2 * x), "This adds the two acute angles, the %d° one and the one opposite it. The question asks for the obtuse ones." % x,
         "2 × %d" % x),
        (deg(360 - x), "This adds all the other three angles. Only the two obtuse ones are wanted.", "360 − %d" % x),
    ]
    hints = [
        "Two next-door angles at a crossing make a straight line, 180°. Opposite angles are equal.",
        "Find one obtuse angle from 180 − %d, then remember there are two equal ones." % x,
        "A similar one: if one angle is 70°, each obtuse angle is 110°, and the two together make 220°.",
    ]
    steps = [
        "An obtuse angle sits next to the %d° angle on a straight line: 180 − %d = %d°." % (x, x, ob),
        "The other obtuse angle is opposite it, so it is also %d°." % ob,
        "Sum = %d + %d = %d°." % (ob, ob, ans),
        "So the two obtuse angles add up to %d°." % ans,
    ]
    beats = [
        B("Two straight lines cross and make four angles. One of them is %d degrees. We want the two obtuse angles added together." % x,
          W("q", "Two lines cross; one angle is %d°" % x, "given", True), W("q2", "Sum of the two obtuse angles = ?", label=True)),
        B("The angle next door to the %d degree angle sits with it on a straight line. What do they add up to?" % x,
          ask=ASK(["180°", "90°", "360°"], 0, "Next-door angles along a straight line make a half turn, 180 degrees.", rot=k)),
        B("So one obtuse angle is 180 minus %d, which is %d degrees." % (x, ob), W("s1", "180 − %d = %d" % (x, ob))),
        B("The other obtuse angle is opposite this one. Opposite angles at a crossing are equal, so it is %d too." % ob,
          W("s2", "Opposite angle = %s" % deg(ob), label=True)),
        B("Add the two: %d plus %d is %d." % (ob, ob, ans),
          W("s3", "%d + %d = %d" % (ob, ob, ans)), W("ans", "Sum = %s" % deg(ans), "answer", True), MARK("ans", deg(ans))),
        B("Check: the four angles make a full turn. %d plus %d plus %d plus %d is 360." % (x, x, ob, ob),
          W("c1", "%d + %d + %d + %d = 360" % (x, x, ob, ob))),
        B("So the two obtuse angles add up to %d degrees." % ans),
    ]
    note = "Yes! Each obtuse angle is 180 − %d = %d°, and %d + %d = %d°." % (x, ob, ob, ob, ans)
    return tpl, item(q=q, ans=deg(ans), ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats,
                     key=("cross", x))


# ── 4. The smaller angle between the hands at a whole hour (Easy) ────────────

def e_clock(rng, k):
    tpl = "ab"[k % 2]
    h = rng.choice([8, 10])
    gaps = 12 - h
    big = h * 30
    ans = gaps * 30
    need(ans == 360 - big and ans < 180, "smaller clock angle two ways")
    if tpl == "a":
        name, he, his, _ = person(rng)
        q = ("%s's school bus comes at %d o'clock in the morning. What is the smaller angle between the hour hand "
             "and the minute hand of a clock at that time?" % (name, h))
    else:
        q = ("A temple bell rings at %d o'clock every night. At that moment, what is the smaller angle between "
             "the hour hand and the minute hand of a clock?" % h)
    wrong = [
        (deg(big), "This goes the long way round, from the 12 to the %d. That is the bigger angle; the smaller one goes the other way." % h,
         "%d × 30" % h),
        (deg(180 - ans), "This takes the gap away from 180°. The angle between the hands is the gap itself.",
         "180 − %d × 30" % gaps),
        (deg(gaps * 6), "This uses 6° for each gap. 6° is the step between two minute marks; each hour gap is 30°.",
         "%d × 6" % gaps),
    ]
    hints = [
        "The 12 numbers on a clock face split the full turn of 360° into 12 equal gaps.",
        "At %d o'clock the minute hand points at the 12. Count the hour gaps the short way, from the %d to the 12." % (h, h),
        "A similar one: at 9 o'clock the hands are 3 gaps apart, so the angle is 3 × 30 = 90°.",
    ]
    steps = [
        "At %d o'clock the minute hand points at the 12 and the hour hand at the %d." % (h, h),
        "Each gap between two numbers on the dial is 360 ÷ 12 = 30°.",
        "The short way from the %d to the 12 is %d gaps: %d × 30 = %d°." % (h, gaps, gaps, ans),
        "So the smaller angle is %d°." % ans,
    ]
    beats = [
        B("At %d o'clock, how far apart are the two hands of a clock?" % h,
          W("q", "Smaller angle between the hands at %d o'clock" % h, "given", True), W("q2", "Angle = ?", label=True)),
        B("The 12 numbers split a full turn into 12 equal gaps. 360 divided by 12 is 30.", W("s1", "360 ÷ 12 = 30")),
        B("The minute hand points at the 12 and the hour hand at the %d. Which way round is shorter?" % h,
          ask=ASK(["from the %d on to the 12" % h, "from the 12 round to the %d" % h], 0,
                  "Going on from the %d to the 12 passes fewer numbers, so that way is shorter." % h, rot=k)),
        B("That is %d gaps of 30 degrees each: %d times 30 is %d." % (gaps, gaps, ans),
          W("s2", "%d × 30 = %d" % (gaps, ans)), W("ans", "Smaller angle = %s" % deg(ans), "answer", True), MARK("ans", deg(ans))),
        B("Check: the two ways round make a full turn. %d plus %d is 360." % (ans, big),
          W("c0", "%d × 30 = %d" % (h, big)), W("c1", "%d + %d = 360" % (ans, big))),
        B("So the smaller angle between the hands is %d degrees. Each hour gap is 30 degrees." % ans),
    ]
    note = "Yes! The hands are %d hour gaps apart, and %d × 30 = %d°." % (gaps, gaps, ans)
    return tpl, item(q=q, ans=deg(ans), ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats,
                     key=("clock", h))


# ── 5. A clockwise turn on the compass (Easy) ────────────────────────────────

DIRS = ["North", "North-East", "East", "South-East", "South", "South-West", "West", "North-West"]


def e_compass(rng, k):
    tpl = "ab"[k % 2]
    i = rng.randrange(8)
    s = rng.choice([3, 5, 6])
    j = (i + s) % 8
    start, end = DIRS[i], DIRS[j]
    ans = s * 45
    need((j * 45 - i * 45) % 360 == ans, "compass turn two ways")
    if tpl == "a":
        name, he, _his, _ = person(rng)
        q = ("%s is facing %s. %s turns clockwise until %s faces %s. Through how many degrees has %s turned?"
             % (name, start, he.capitalize(), he, end, he))
        who = name
    else:
        q = ("The arrow of a weather vane points %s. The wind turns it clockwise until it points %s. "
             "Through how many degrees has the arrow turned?" % (start, end))
        who = "the arrow"
    wrong = [
        (deg((8 - s) * 45), "This is the turn the other way round, anticlockwise. The turn here is clockwise.",
         "(8 − %d) × 45" % s),
        (deg(s * 90), "This uses 90° for each step. The compass has 8 directions, so each step is only 45°.",
         "%d × 90" % s),
        (deg((s + 1) * 45), "This counts the directions from %s to %s with both ends included. Count the steps between them: there are %d."
         % (start, end, s), "(%d + 1) × 45" % s),
    ]
    hints = [
        "A compass has 8 directions, equally spaced round a full turn of 360°.",
        "Count the steps clockwise from %s to %s, then multiply by the size of one step." % (start, end),
        "A similar one: clockwise from North to West is 6 steps, so the turn is 6 × 45 = 270°.",
    ]
    steps = [
        "The 8 directions split the full turn, so each step is 360 ÷ 8 = 45°.",
        "Clockwise from %s to %s is %d steps." % (start, end, s),
        "Turn = %d × 45 = %d°." % (s, ans),
        "So %s has turned through %d°." % (who, ans),
    ]
    beats = [
        B("We start facing %s and turn clockwise until we face %s. How big is the turn?" % (start, end),
          W("q", "Clockwise: %s to %s" % (start, end), "given", True), W("q2", "Turn = ?", label=True)),
        B("The 8 directions of the compass share a full turn. 360 divided by 8 is 45, so each step is 45 degrees.",
          W("s1", "360 ÷ 8 = 45")),
        B("Now count the steps clockwise from %s to %s. How many are there?" % (start, end),
          ask=ASK(["%d steps" % s, "%d steps" % (s + 1), "%d steps" % (8 - s)], 0,
                  "Count the moves from one direction to the next, not the directions themselves: there are %d." % s, rot=k)),
        B("%d steps of 45 degrees: %d times 45 is %d." % (s, s, ans),
          W("s2", "%d × 45 = %d" % (s, ans)), W("ans", "Turn = %s" % deg(ans), "answer", True), MARK("ans", deg(ans))),
        B("Check: the turn the other way would be %d steps, and the two turns together make a full turn." % (8 - s),
          W("c1", "%d × 45 = %d" % (8 - s, (8 - s) * 45)), W("c2", "%d + %d = 360" % (ans, (8 - s) * 45))),
        B("So the turn is %d degrees. Each step on the compass is 45 degrees." % ans),
    ]
    note = "Yes! Clockwise from %s to %s is %d steps of 45°, and %d × 45 = %d°." % (start, end, s, s, ans)
    return tpl, item(q=q, ans=deg(ans), ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats,
                     key=("compass", i, s))


# ── 6. The angle made by some equal slices at the centre (Easy) ──────────────

def e_slices(rng, k):
    tpl = "ab"[k % 2]
    parts = rng.choice([6, 8, 9, 10, 12])
    m = rng.randrange(2, parts - 1)
    retry_unless(2 * m != parts)
    one = 360 // parts
    ans = m * one
    need(F(m, parts) * 360 == ans and (parts - m) * one + ans == 360, "slices two ways")
    name, he, his, _ = person(rng)
    if tpl == "a":
        q = ("A round cake is cut into %d equal slices from the centre. %s takes %d of the slices. "
             "What angle do %s slices make together at the centre?" % (parts, name, m, his))
        thing, whose = "slices", "%s's" % name
    else:
        q = ("A round rangoli is split into %d equal parts by straight lines from its centre. %s colours %d of the parts red. "
             "What angle do the red parts make together at the centre?" % (parts, name, m))
        thing, whose = "parts", "the red"
    wrong = [
        (deg(one), "This is the angle of one %s. There are %d of them." % (thing[:-1], m), "360 ÷ %d" % parts),
        (deg((parts - m) * one), "This is the angle of the %s that are left over, not %s ones." % (thing, whose),
         "(%d − %d) × 360 ÷ %d" % (parts, m, parts)),
    ]
    if (m * 180) % parts == 0:
        wrong.append((deg(m * 180 // parts), "This shares out 180°. The %s fill the whole turn round the centre, which is 360°." % thing,
                      "%d × 180 ÷ %d" % (m, parts)))
    wrong.append((deg(m * 30), "This uses 30° for each %s, as for the hours on a clock. Here the full turn is shared by %d %s."
                  % (thing[:-1], parts, thing), "%d × 30" % m))
    hints = [
        "All the %s together go once round the centre, a full turn of 360°." % thing,
        "Find the angle of one %s first: 360° ÷ %d." % (thing[:-1], parts),
        "A similar one: 5 equal slices have 72° each, so 2 of them make 2 × 72 = 144°.",
    ]
    steps = [
        "The %d equal %s share the full turn, so each one has 360 ÷ %d = %d°." % (parts, thing, parts, one),
        "%d of them make %d × %d = %d°." % (m, m, one, ans),
        "So the angle at the centre is %d°." % ans,
    ]
    beats = [
        B("A circle is cut into %d equal %s from the centre, and we want the angle made by %d of them." % (parts, thing, m),
          W("q", "%d equal %s; %d of them" % (parts, thing, m), "given", True), W("q2", "Angle at the centre = ?", label=True)),
        B("All the %s together go once round the centre. What angle is that?" % thing,
          ask=ASK(["360°", "180°", "90°"], 0, "Once round the centre is a full turn, 360 degrees.", rot=k)),
        B("So one %s has 360 divided by %d, which is %d degrees." % (thing[:-1], parts, one), W("s1", "360 ÷ %d = %d" % (parts, one))),
        B("%d of them make %d times %d, which is %d." % (m, m, one, ans),
          W("s2", "%d × %d = %d" % (m, one, ans)), W("ans", "Angle = %s" % deg(ans), "answer", True), MARK("ans", deg(ans))),
        B("Check: the %s left over make the rest of the turn. %d plus %d is 360." % (thing, ans, (parts - m) * one),
          W("c1", "%d × %d = %d" % (parts - m, one, (parts - m) * one)), W("c2", "%d + %d = 360" % (ans, (parts - m) * one))),
        B("So the %s make %d degrees at the centre. Find one %s first, then multiply." % (thing, ans, thing[:-1])),
    ]
    note = "Yes! Each %s is 360 ÷ %d = %d°, and %d × %d = %d°." % (thing[:-1], parts, one, m, one, ans)
    return tpl, item(q=q, ans=deg(ans), ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats,
                     key=("slices", parts, m))


TYPES = [
    ("third-angle-on-a-line", "Easy", 2, e_line),
    ("fourth-angle-round-a-point", "Easy", 2, e_point),
    ("crossing-lines-obtuse-pair", "Easy", 2, e_cross),
    ("clock-at-the-hour", "Easy", 2, e_clock),
    ("compass-turn", "Easy", 2, e_compass),
    ("equal-slices-at-the-centre", "Easy", 2, e_slices),
]
