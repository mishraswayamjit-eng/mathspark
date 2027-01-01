"""Grade 4 Triangles (gr4_triangles): new questions on the types the Grade 4 papers ask (third
angle, angles in a ratio, isosceles twins, which angle can an isosceles triangle have, right
triangles, perimeter of equilateral and isosceles triangles, area, which lengths cannot make a
triangle, how many triangles from a set of sticks). Each template computes its answer two ways.
"""
from fractions import Fraction as F
from itertools import combinations

from g4c_kit import missing_lesson, parts_lesson
from g4c_lib import (ANS, ASK, B, Bad, FIG, G, MARK, NOTE, STRIKE, W, ask_order, check_it, check_sum, deg, from_text, fx,
                     generate, item, pick, slip, terminating)

NODE = "gr4_triangles"
TRI_PTS = [[5.0, 0.0], [0.0, 2.89], [10.0, 2.89]]


def off10(x, avoid):
    """A nearby number (10 or 20 away): its note must be a "Check it" sum for that number."""
    for c in (x + 10, x - 10, x + 20, x - 20):
        if c > 0 and c not in avoid:
            return c
    raise Bad("slip")


def parts_made(total, n, p):
    """The arithmetic for p of n equal parts of total: "180 ÷ 6" or "180 ÷ 6 × 3"."""
    return "%s ÷ %d" % (fx(total), n) if p == 1 else "%s ÷ %d × %d" % (fx(total), n, p)


def cm(v, unit="cm"):
    return "%s %s" % (fx(v), unit)


def sq(v, unit="cm"):
    return "%s sq %s" % (fx(v), unit)


UNIT_WORD = {"cm": "centimetres", "m": "metres"}


# ── 1. Third angle of a triangle ─────────────────────────────────────────────

THIRD_STORIES = [
    "In triangle PQR, angle P is {a} and angle Q is {b}. What is angle R?",
    "Two angles of a triangle are {a} and {b}. What is the third angle?",
    "A triangular flag has two of its angles equal to {a} and {b}. What is its third angle?",
    "Aman cuts a triangle out of card. Two of its corners measure {a} and {b}. How big is the third corner?",
]


def third_angle(r, i):
    half = i % 7 in (4, 5, 6)
    a = F(r.randint(30, 95)) + (F(1, 2) if half else 0)
    b = F(r.randint(25, 80)) + (F(1, 2) if half and i % 2 else 0)
    s = a + b
    x = 180 - s
    if x < 20 or x > 120 or x in (a, b):
        raise Bad("shape")
    check = next(F(v, 2) for v in range(1, 361) if s + F(v, 2) == 180)
    text = pick(("third", i), THIRD_STORIES).format(a=deg(a), b=deg(b))
    slips = [slip("%s + %s" % (fx(a), fx(b)), "That is the two angles added together: {sum}. Take that away from 180 to find the third angle.", deg),
             slip("360 − %s" % fx(s), "That uses 360: {sum}. The three angles of a triangle add up to 180°.", deg),
             check_sum(deg, off10(x, {s, 360 - s}), [a, b], 180, "Take %s away from 180 again." % fx(s))]
    fig = {"kind": "triangle", "shape": "scalene", "angles": {"a": "?", "b": deg(a), "c": deg(b)}}
    final = {"kind": "triangle", "shape": "scalene", "angles": {"a": deg(x), "b": deg(a), "c": deg(b)}}
    beats, got = missing_lesson(
        "third%d" % i, "Triangle: angles %s, %s and ?" % (deg(a), deg(b)), fig, 180, [a, b], "the third angle",
        "Angles of a triangle = 180°", ("180°", ["360°", "90°"]),
        "Tear the three corners off a paper triangle and they fit together along a straight line. A straight line is 180 degrees.",
        "Third angle = %s" % deg(x), final,
        "The trap is to stop after adding. The sum is only the two angles we know; the third angle is what is left.",
        "So for the third angle of a triangle: add the two you know, then take that away from 180.",
        "A triangle has three angles, and we know two of them.")
    assert got == x
    return item("third_angle", "Medium" if not half else "Hard", text, deg(x), x, check,
                "Yes! %s + %s + %s = 180." % (fx(a), fx(b), fx(x)), slips,
                ["What do the three angles of every triangle add up to?",
                 "The three angles make 180°. Add the two you know and take the total away from 180°.",
                 "A similar one: angles of 50° and 60° make 110°, so the third angle is 180° − 110° = 70°."],
                [("The angles of a triangle add up to 180°.", None),
                 ("Add the two angles we know.", "%s + %s = %s" % (fx(a), fx(b), fx(s))),
                 ("Take this away from 180°.", "180 − %s = %s" % (fx(s), fx(x))),
                 ("The third angle is %s." % deg(x), None)],
                beats, board="geometry")


# ── 2. Angles in a ratio ─────────────────────────────────────────────────────

RATIOS = [(1, 2, 3), (1, 1, 4), (2, 3, 4), (1, 2, 6), (1, 3, 5), (1, 1, 2), (2, 3, 5), (1, 4, 7), (1, 2, 9), (3, 4, 5), (1, 5, 6), (2, 5, 8)]
USED_RATIOS = {}   # each ratio once in this pass (reset by build())
RATIO_STORIES = [
    "The angles of a triangle are in the ratio {r}. What is the {w} angle?",
    "Neha draws a triangle whose angles are in the ratio {r}. How big is its {w} angle?",
    "The three angles of a triangular garden are in the ratio {r}. Find the {w} angle.",
]


def ratio_tri(r, i):
    parts = list(RATIOS[r.randrange(len(RATIOS))])
    if tuple(parts) in USED_RATIOS and USED_RATIOS[tuple(parts)] != i:
        raise Bad("ratio already used")
    USED_RATIOS[tuple(parts)] = i
    n = sum(parts)
    if 180 % n:
        raise Bad("not whole")
    one = F(180, n)
    want_word = ["largest", "largest", "largest", "smallest", "largest", "largest", "largest"][i % 7]
    want = parts.index(max(parts)) if want_word == "largest" else parts.index(min(parts))
    ans = one * parts[want]
    check = F(180) * parts[want] / n
    rtxt = " : ".join(str(p) for p in parts)
    text = pick(("rts", i), RATIO_STORIES).format(r=rtxt, w=want_word)
    op = min(parts) if want_word == "largest" else max(parts)
    other = one * op
    other_slip = lambda: slip(parts_made(180, n, op), "That is the %s angle: {sum}. The question asks for the %s one." % ("smallest" if want_word == "largest" else "largest", want_word), deg)
    if other == one:
        op = sorted(parts)[1]
        other = one * op
        other_slip = lambda: slip(parts_made(180, n, op), "That is the middle angle: {sum}. The question asks for the %s one." % want_word, deg)
    if other == one or other == ans:
        other = F(180, 3)
        other_slip = lambda: slip("180 ÷ 3", "That shares 180 equally among the 3 angles: {sum}. They are not all equal: they are in the ratio %s." % " : ".join(str(p) for p in parts), deg)
    slips = [slip("180 ÷ %d" % n, "That is only 1 part: {sum}. The %s angle has %d part%s." % (want_word, parts[want], "" if parts[want] == 1 else "s"), deg),
             other_slip(),
             slip(parts_made(360, n, parts[want]), "That shares 360: {sum}. The angles of a triangle add up to 180°.", deg)]
    corners = ["%d part%s" % (p, "" if p == 1 else "s") for p in parts]
    fig = {"kind": "polygon", "points": TRI_PTS, "corners": corners}
    final = {"kind": "polygon", "points": TRI_PTS, "corners": [deg(one * p) for p in parts]}
    beats, got = parts_lesson(
        "rt%d" % i, "Angles in the ratio %s. %s angle = ?" % (rtxt, want_word.capitalize()), fig, 180, parts, want,
        "%s angle" % want_word, "Angles of a triangle = 180°", "%s angle = %s" % (want_word.capitalize(), deg(ans)), final,
        "The angles of this triangle are in the ratio %s. We want the %s angle." % (rtxt.replace(" : ", " to "), want_word),
        "So with a ratio: add the parts, divide 180 by that to get 1 part, then multiply by the parts you need.")
    assert got == ans
    return item("ratio_tri", "Medium" if i % 7 in (0, 1, 5) else "Hard", text, deg(ans), ans, check,
                "Yes! 1 part is %s, so the %s angle is %s." % (deg(one), want_word, deg(ans)), slips,
                ["The three angles share 180° in the ratio %s." % rtxt,
                 "Add the ratio numbers to find how many equal parts there are. Then 180° ÷ parts gives 1 part.",
                 "A similar one: ratio 1 : 2 : 3 has 6 parts. 180° ÷ 6 = 30°, so the angles are 30°, 60° and 90°."],
                [("The angles share 180° in the ratio %s." % rtxt, None),
                 ("Add the parts.", " + ".join(str(p) for p in parts) + " = %d" % n),
                 ("Find 1 part.", "180 ÷ %d = %s" % (n, fx(one))),
                 ("The %s angle has %d part%s." % (want_word, parts[want], "" if parts[want] == 1 else "s"), "%d × %s = %s" % (parts[want], fx(one), fx(ans)))],
                beats, board="geometry")


# ── 3. Isosceles: vertex angle given, find a base angle ──────────────────────

def iso_base(r, i):
    v = F(r.randint(20, 130))
    if i % 2:
        v += 1   # an odd vertex angle gives a half-degree base angle
    if v % 2 == 0 and i % 2:
        raise Bad("want odd")
    left = 180 - v
    x = left / 2
    check = next(F(k, 2) for k in range(1, 361) if v + 2 * F(k, 2) == 180)
    text = pick(("isb", i), [
        "The angle between the two equal sides of an isosceles triangle is {v}. What is each of the other two angles?",
        "An isosceles triangle has a vertex angle of {v}. How big is each base angle?",
        "A roof frame is an isosceles triangle. The angle at the top, between the two equal sloping sides, is {v}. What is each angle at the bottom?",
    ]).format(v=deg(v))
    assert 180 - v / 2 != x
    slips = [slip("180 − %s" % fx(v), "That is both base angles together: {sum}. Each base angle is half of it.", deg),
             from_text(deg(v), "%s is the vertex angle itself. The two base angles share what is left of 180°." % deg(v)),
             slip("180 − %s ÷ 2" % fx(v), "That halves the vertex angle and takes that from 180: {sum}. Take the whole vertex angle from 180° first, then halve what is left.", deg)]
    if len({s[0] for s in slips} | {deg(x)}) != 4:
        raise Bad("dup")
    halves = []
    if left >= 20 and left % 10:
        tens = left - left % 10
        halves = ["%s ÷ 2 = %s" % (fx(tens), fx(tens / 2)), "%s ÷ 2 = %s" % (fx(left % 10), fx((left % 10) / 2))]
    ch, ai = ask_order("isb%d" % i, "180 − %s = %s" % (fx(v), fx(left)), ["180 + %s = %s" % (fx(v), fx(180 + v)), "just %s" % fx(v)])
    ch2, ai2 = ask_order("isc%d" % i, deg(x), [deg(left), deg(off10(x, {left}))])
    beats = [
        B("The vertex angle of this isosceles triangle is %s degrees. How big is each base angle?" % fx(v),
          G("l1", "Isosceles triangle. Vertex angle = %s. Each base angle = ?" % deg(v)),
          FIG("f1", {"kind": "triangle", "shape": "isosceles", "angles": {"a": deg(v), "b": "?", "c": "?"}, "note": "The two base angles marked ? are equal"})),
        B("The vertex angle is at the top, between the two equal sides. The two base angles at the bottom are equal, like twins."),
        B("The three angles of a triangle make 180. So what do the two base angles share?", W("r", "Angles of a triangle = 180°", label=True),
          ask=ASK(ch, ai, "Take the vertex angle out of the 180. What is left belongs to the two base angles together.")),
        B("%s. That is both base angles together." % fx(left), W("l2", "180 − %s = %s" % (fx(v), fx(left)))),
        B("So how big is each base angle?", ask=ASK(ch2, ai2, "The two base angles are equal, and they share %s. So each one is half of %s." % (fx(left), fx(left)))),
        B("Half of %s is %s." % (fx(left), fx(x)), *([W("h%d" % k, t) for k, t in enumerate(halves)] + [W("l3", "%s ÷ 2 = %s" % (fx(left), fx(x)))])),
        B("So each base angle is %s degrees." % fx(x), ANS("a", "Each base angle = %s" % deg(x)), MARK("a", deg(x))),
        B("Check: %s plus %s plus %s makes 180." % (fx(v), fx(x), fx(x)), W("c", "%s + %s + %s = 180" % (fx(v), fx(x), fx(x))),
          FIG("f2", {"kind": "triangle", "shape": "isosceles", "angles": {"a": deg(v), "b": deg(x), "c": deg(x)}})),
        B("When you know the vertex angle: take it from 180, then halve what is left."),
    ]
    return item("iso_base", "Medium" if i % 2 == 0 else "Hard", text, deg(x), x, check,
                "Yes! %s + %s + %s = 180." % (fx(v), fx(x), fx(x)), slips,
                ["An isosceles triangle has two equal angles, the base angles.",
                 "Take the vertex angle away from 180°. The two base angles share what is left equally.",
                 "A similar one: vertex angle 40°. 180° − 40° = 140°, and half of 140° is 70°."],
                [("The angles of a triangle add up to 180°.", None),
                 ("Take away the vertex angle.", "180 − %s = %s" % (fx(v), fx(left))),
                 ("The two equal base angles share this.", "%s ÷ 2 = %s" % (fx(left), fx(x))),
                 ("Each base angle is %s." % deg(x), None)],
                beats, board="geometry")


# ── 4. Isosceles: base angle given, find the vertex angle ────────────────────

def iso_vertex(r, i):
    b = F(r.randint(35, 85)) + (F(1, 2) if i % 5 in (3, 4) else 0)
    x = 180 - 2 * b
    if x < 10 or x == b:
        raise Bad("shape")
    check = next(F(k, 2) for k in range(1, 361) if 2 * b + F(k, 2) == 180)
    text = pick(("isv", i), [
        "Each of the two equal angles of an isosceles triangle is {b}. What is the third angle?",
        "In an isosceles triangle, the two base angles are {b} each. What is the vertex angle?",
        "A slice of cake is shaped like an isosceles triangle. Its two equal corners are {b} each. How big is the third corner?",
    ]).format(b=deg(b))
    slips = [slip("180 − %s" % fx(b), "That takes away only one base angle: {sum}. There are two equal angles of %s." % deg(b), deg),
             slip("%s + %s" % (fx(b), fx(b)), "That is the two equal angles together: {sum}. The third angle is what is left of 180°.", deg),
             check_sum(deg, off10(x, {180 - b, 2 * b}), [b, b], 180, "Take %s away from 180 again." % fx(2 * b))]
    fig = {"kind": "triangle", "shape": "isosceles", "angles": {"a": "?", "b": deg(b), "c": deg(b)}}
    final = {"kind": "triangle", "shape": "isosceles", "angles": {"a": deg(x), "b": deg(b), "c": deg(b)}}
    beats, got = missing_lesson(
        "isv%d" % i, "Isosceles triangle: angles %s, %s and ?" % (deg(b), deg(b)), fig, 180, [b, b], "the third angle",
        "Angles of a triangle = 180°", ("180°", ["360°", "90°"]),
        "The three corners of any triangle fit together along a straight line, and a straight line is 180 degrees.",
        "Third angle = %s" % deg(x), final,
        "The slip to avoid is taking away only one of the equal angles. Both of them are in the triangle.",
        "So in an isosceles triangle: the equal angle counts twice. Add both, then take the sum from 180.",
        "An isosceles triangle has two equal angles. Here each one is %s degrees." % fx(b))
    assert got == x
    return item("iso_vertex", "Medium" if i % 5 < 3 else "Hard", text, deg(x), x, check,
                "Yes! %s + %s + %s = 180." % (fx(b), fx(b), fx(x)), slips,
                ["The triangle has two angles of %s, not one." % deg(b),
                 "Add the two equal angles and take the total away from 180°.",
                 "A similar one: base angles of 70° each make 140°, so the third angle is 180° − 140° = 40°."],
                [("The angles of a triangle add up to 180°.", None),
                 ("Add the two equal angles.", "%s + %s = %s" % (fx(b), fx(b), fx(2 * b))),
                 ("Take this away from 180°.", "180 − %s = %s" % (fx(2 * b), fx(x))),
                 ("The third angle is %s." % deg(x), None)],
                beats, board="geometry")


# ── 5. Right-angled triangle: the other acute angle ──────────────────────────

def right_tri(r, i):
    a = F(r.randint(15, 75)) + (F(1, 2) if i % 6 in (4, 5) else 0)
    x = 90 - a
    if x == a:
        raise Bad("same")
    s = 90 + a
    check = next(F(k, 2) for k in range(1, 181) if a + F(k, 2) == 90)
    text = pick(("rtr", i), [
        "In triangle ABC, angle B is a right angle and angle A is {a}. What is angle C?",
        "One angle of a right-angled triangle is {a}. What is the third angle?",
        "A ladder leans against a wall, and the wall, the ground and the ladder make a right-angled triangle. The ladder makes an angle of {a} with the ground. What angle does it make with the wall?",
    ]).format(a=deg(a))
    slips = [slip("180 − %s" % fx(a), "That forgets the right angle: {sum}. The triangle also has a 90° angle.", deg),
             slip("90 + %s" % fx(a), "That is the right angle and the given angle together: {sum}. Take that from 180°.", deg),
             check_sum(deg, off10(x, {180 - a, s}), [90, a], 180, "Take %s away from 180 again." % fx(s))]
    fig = {"kind": "polygon", "points": [[0, 0], [0, 7.5], [10, 7.5]], "rightAngles": [1], "corners": ["?", "90°", deg(a)]}
    final = {"kind": "polygon", "points": [[0, 0], [0, 7.5], [10, 7.5]], "rightAngles": [1], "corners": [deg(x), "90°", deg(a)]}
    beats, got = missing_lesson(
        "rtr%d" % i, "Right-angled triangle: angles 90°, %s and ?" % deg(a), fig, 180, [F(90), a], "the third angle",
        "Angles of a triangle = 180°", ("180°", ["90°", "360°"]),
        "Every triangle's three angles make 180 degrees together. The 90 is just one of the three angles here.",
        "Third angle = %s" % deg(x), final,
        "The slip to avoid is forgetting the right angle. It is one of the three angles, so it must be counted.",
        "So in a right-angled triangle the other two angles always make 90 together.",
        "This triangle has a right angle, 90 degrees, and an angle of %s degrees." % fx(a))
    assert got == x
    return item("right_tri", "Easy" if i % 6 in (0, 1) else "Medium", text, deg(x), x, check,
                "Yes! 90 + %s + %s = 180." % (fx(a), fx(x)), slips,
                ["A right angle is 90°. The three angles of the triangle still add up to 180°.",
                 "Add 90° and %s, then take the total from 180°." % deg(a),
                 "A similar one: angles 90° and 35° make 125°, so the third angle is 180° − 125° = 55°."],
                [("The angles of a triangle add up to 180°, and one of them is 90°.", None),
                 ("Add the two angles we know.", "90 + %s = %s" % (fx(a), fx(s))),
                 ("Take this away from 180°.", "180 − %s = %s" % (fx(s), fx(x))),
                 ("The third angle is %s." % deg(x), None)],
                beats, board="geometry")


# ── 6. Which of these can be another angle of the isosceles triangle? ────────

def iso_which(r, i):
    g = F(r.randint(31, 79))
    if g % 2 == 0:
        g += 1
    t1 = 180 - 2 * g          # g as a twin: the third angle
    tw = (180 - g) / 2        # g as the odd angle: each twin
    ans = tw
    wrongs = [180 - g, 90 - g, g / 2 if (g / 2) not in (g, t1, tw) else g + 5]
    if any(w in (g, t1, tw) for w in wrongs) or len({ans, *wrongs}) != 4:
        raise Bad("overlap")
    check = next(F(k, 2) for k in range(1, 361) if g + 2 * F(k, 2) == 180)
    text = "One angle of an isosceles triangle is %s. Which of these can be another angle of the same triangle?" % deg(g)
    assert wrongs[2] == g / 2
    slips = [slip("180 − %s" % fx(g), "That is both equal angles together when %s is the odd angle: {sum}. Each of them is half of it." % deg(g), deg),
             slip("90 − %s" % fx(g), "That takes %s from 90: {sum}. That would need a right angle, and then no two angles would be equal." % deg(g), deg),
             slip("%s ÷ 2" % fx(g), "That halves %s: {sum}. Halving does not give another angle here. Try %s as one of the equal angles, then as the odd angle: the other angles are %s or %s." % (
                 deg(g), deg(g), deg(t1), deg(tw)), deg)]

    def lesson(options):
        half_line = "%s ÷ 2 = %s" % (fx(180 - g), fx(tw))
        opts = ", ".join(options[:3]) + " or " + options[3]
        ch, ai = ask_order("isw%d" % i, "180 − %s = %s" % (fx(g), fx(180 - g)), ["180 + %s = %s" % (fx(g), fx(180 + g)), "just %s" % fx(g)])
        return [
            B("One angle of an isosceles triangle is %s degrees. Which of these can be another of its angles?" % fx(g),
              G("l1", "Isosceles triangle with one angle of %s." % deg(g)), G("l2", "Which can be another of its angles?"),
              G("l3", opts)),
            B("An isosceles triangle has two equal angles, the twins, and one odd angle. The %s could be a twin, or it could be the odd one. We try both." % fx(g),
              W("l4", "3 angles = 180°", label=True)),
            B("Case 1: %s is a twin. %s plus %s is %s, and 180 minus %s is %s." % (fx(g), fx(g), fx(g), fx(2 * g), fx(2 * g), fx(t1)),
              W("c1", "Case 1: %s, %s, ?" % (deg(g), deg(g)), label=True), W("l5", "%s + %s = %s" % (fx(g), fx(g), fx(2 * g))),
              W("l6", "180 − %s = %s" % (fx(2 * g), fx(t1)))),
            B("So in case 1 the other angles are %s and %s. Neither of those is among the choices. On to case 2." % (fx(g), fx(t1))),
            B("Case 2: %s is the odd one. What do the twins share between them?" % fx(g), W("c2", "Case 2: %s, ?, ?" % deg(g), label=True),
              ask=ASK(ch, ai, "The three angles make 180. Take away the %s, and the twins share what is left." % fx(g))),
            B("%s. Careful: that is both twins together, not one angle." % fx(180 - g), W("l7", "180 − %s = %s" % (fx(g), fx(180 - g)))),
            B("Each twin is half of %s, which is %s." % (fx(180 - g), fx(tw)), W("l8", half_line)),
            B("Check: %s plus %s plus %s makes 180." % (fx(g), fx(tw), fx(tw)), W("l9", "%s + %s + %s = 180" % (fx(g), fx(tw), fx(tw)))),
            B("So another angle of the triangle can be %s degrees." % fx(tw), ANS("a", deg(tw)), MARK("a", deg(tw)), MARK("l3", deg(tw))),
            B("For isosceles puzzles, try the angle as a twin, then as the odd one."),
        ]

    it = item("iso_which", "Hard", text, deg(ans), ans, check, "Yes! %s + %s + %s = 180." % (fx(g), fx(tw), fx(tw)), slips,
              ["An isosceles triangle has two equal angles. The %s could be one of the equal pair, or the odd one." % deg(g),
               "Try both cases. If %s is the odd angle, the equal pair share 180° − %s." % (deg(g), deg(g)),
               "A similar one: one angle is 50°. As a twin: 50°, 50°, 80°. As the odd angle: 50°, 65°, 65°."],
              [("Case 1: %s is one of the two equal angles." % deg(g), "180 − %s − %s = %s" % (fx(g), fx(g), fx(t1))),
               ("The other angles are %s and %s: neither is a choice." % (deg(g), deg(t1)), None),
               ("Case 2: %s is the odd angle. The equal angles share the rest." % deg(g), "180 − %s = %s" % (fx(g), fx(180 - g))),
               ("Each equal angle is half of that.", "%s ÷ 2 = %s" % (fx(180 - g), fx(tw)))],
              lesson, board="geometry")
    return it


# ── 7. Equilateral triangles: side, perimeter, joined, same as a square ──────

def equi(r, i):
    mode = ["back", "back", "joined", "joined", "square", "square"][i % 6]
    if mode == "back":
        s = r.randint(7, 40)
        p = 3 * s
        text = pick(("eqb", i), [
            "The perimeter of an equilateral triangle is {p} cm. How long is each side?",
            "A wire {p} cm long is bent to make an equilateral triangle, with nothing left over. How long is each side?",
        ]).format(p=p)
        ans, check = F(s), F(p, 3)
        slips = [slip("%d ÷ 2" % p, "That shares the perimeter among 2 sides: {sum}. A triangle has 3 sides.", cm),
                 slip("%d × 3" % p, "That multiplies by 3: {sum}. One side must be shorter than the whole way round.", cm),
                 slip("%d ÷ 4" % p, "That shares the perimeter among 4 sides, as for a square: {sum}. A triangle has 3.", cm) if p % 4 == 0
                 else check_it(cm(s + 3), "Check it: 3 × %d = %d, not %d." % (s + 3, 3 * (s + 3), p))]
        ch, ai = ask_order("eqb%d" % i, "%d ÷ 3" % p, ["%d × 3" % p, "%d ÷ 2" % p])
        beats = [
            B("The perimeter of an equilateral triangle is %d centimetres. How long is each side?" % p,
              G("l1", "Equilateral triangle, perimeter %d cm. Each side = ?" % p),
              FIG("f1", {"kind": "triangle", "shape": "equilateral", "sides": {"ab": "?", "bc": "?", "ca": "?"}, "note": "Perimeter = %d cm" % p})),
            B("Equilateral means three equal sides. Together they make the perimeter, %d." % p, W("l2", "side + side + side = %d" % p, label=True)),
            B("How do we find one side?", ask=ASK(ch, ai, "The %d is shared equally among 3 sides. Sharing equally means dividing by 3." % p)),
            B("%d divided by 3 is %d." % (p, s), W("l3", "%d ÷ 3 = %d" % (p, s))),
            B("So each side is %d centimetres." % s, ANS("a", "Each side = %d cm" % s), MARK("a", "%d cm" % s)),
            B("Check: %d plus %d plus %d makes %d." % (s, s, s, p), W("c", "%d + %d + %d = %d" % (s, s, s, p)),
              FIG("f2", {"kind": "triangle", "shape": "equilateral", "sides": {"ab": "%d cm" % s, "bc": "%d cm" % s, "ca": "%d cm" % s}})),
            B("Perimeter of an equilateral triangle, divided by 3, gives the side."),
        ]
        steps = [("An equilateral triangle has 3 equal sides.", None), ("Share the perimeter among 3 sides.", "%d ÷ 3 = %d" % (p, s)),
                 ("Each side is %d cm." % s, None)]
        hints = ["Equilateral means all three sides are equal.", "Divide the perimeter by 3.",
                 "A similar one: perimeter 30 cm gives sides of 30 ÷ 3 = 10 cm."]
        diff = "Easy"
    elif mode == "joined":
        s = r.randint(4, 25)
        p = 4 * s
        text = pick(("eqj", i), [
            "Two equilateral triangles, each of side {s} cm, are joined along one side to make a four-sided shape. What is the perimeter of the new shape?",
            "Riya places two equilateral tiles of side {s} cm so that they share one full side, making a rhombus. What is the perimeter of the rhombus?",
        ]).format(s=s)
        ans, check = F(p), F(2 * 3 * s - 2 * s)
        slips = [slip("3 × %d + 3 × %d" % (s, s), "That is the two triangles' perimeters added: {sum}. The shared side is inside the shape and is not part of the edge.", cm),
                 slip("3 × %d + 3 × %d − %d" % (s, s, s), "That takes away the shared side only once: {sum}. It is lost from both triangles, so take it away twice.", cm),
                 slip("3 × %d" % s, "That is the perimeter of one triangle only: {sum}.", cm)]
        ch, ai = ask_order("eqj%d" % i, "4 sides", ["6 sides", "5 sides"])
        beats = [
            B("Two equilateral triangles with sides of %d centimetres are joined along one side. We want the perimeter of the new shape." % s,
              G("l1", "2 equilateral triangles, side %d cm, joined." % s), G("l2", "Perimeter of the new shape = ?"),
              FIG("f1", {"kind": "polygon", "points": [[0, 0], [5, 0], [7.5, 4.33], [2.5, 4.33]], "dashed": [{"from": 1, "to": 3}],
                         "edges": ["%d cm" % s, "%d cm" % s, "%d cm" % s, "%d cm" % s], "note": "Perimeter = ?"})),
            B("Each triangle has 3 sides. The side they share is now inside the shape, so it is not on the edge any more."),
            B("How many sides are on the outside of the new shape?", ask=ASK(ch, ai, "Walk round the outside: each triangle gives 2 outside sides. The joined side is inside.")),
            B("4 sides, and each is %d centimetres. 4 times %d is %d." % (s, s, p), W("l3", "4 × %d = %d" % (s, p))),
            B("So the perimeter is %d centimetres." % p, ANS("a", "Perimeter = %d cm" % p), MARK("a", "%d cm" % p)),
            B("Check another way: 2 triangles have 6 sides. Take away the shared side from both, and 4 are left.", W("c", "6 − 2 = 4")),
            B("When shapes are joined, the edges they share go inside. Count only the outside edges."),
        ]
        steps = [("Each triangle has 3 sides of %d cm. The shared side is inside the new shape." % s, None),
                 ("The new shape has 4 outside sides.", "6 − 2 = 4"), ("Perimeter = 4 sides.", "4 × %d = %d" % (s, p))]
        hints = ["The perimeter is only the outside edge.", "The side where the triangles meet is inside the shape. Count the outside sides.",
                 "A similar one: two equilateral triangles of side 5 cm joined make 4 outside sides, so 4 × 5 = 20 cm."]
        diff = "Medium"
    else:
        a = r.randint(3, 30)
        p = 4 * a
        if p % 3:
            raise Bad("not whole")
        s = p // 3
        text = pick(("eqs", i), [
            "The perimeter of an equilateral triangle is equal to the perimeter of a square of side {a} cm. What is the side of the triangle?",
            "A wire is bent into a square of side {a} cm. The same wire is then bent into an equilateral triangle. How long is each side of the triangle?",
        ]).format(a=a)
        ans, check = F(s), F(4 * a, 3)
        slips = [slip("4 × %d" % a, "That is the whole perimeter: {sum}. The triangle shares it among its 3 sides.", cm),
                 from_text(cm(a), "%d cm is the side of the square. The triangle has fewer sides, so each side is longer." % a),
                 slip("3 × %d ÷ 4" % a, "That swaps the 3 and the 4: {sum}. The square's perimeter is 4 × %d = %d, and the triangle shares it among 3 sides." % (a, p), cm)
                 if (3 * a) % 4 == 0 else check_it(cm(s + 2), "Check it: 3 × %d = %d, not %d." % (s + 2, 3 * (s + 2), p))]
        ch, ai = ask_order("eqs%d" % i, "%d ÷ 3" % p, ["%d ÷ 4" % p, "3 × %d" % a])
        beats = [
            B("An equilateral triangle has the same perimeter as a square of side %d centimetres. What is the side of the triangle?" % a,
              G("q", "Triangle's perimeter = perimeter of a square of side %d cm" % a),
              G("q2", "Side of the triangle = ?"),
              FIG("f", {"kind": "rectangle", "length": "%d cm" % a, "square": True, "note": "An equilateral triangle has the same perimeter. Its side = ?"})),
            B("Start with the shape we know. The square has 4 sides of %d centimetres. 4 times %d is %d." % (a, a, p), W("l1", "4 × %d = %d" % (a, p)),
              NOTE("l1", "%d" % p, "perimeter")),
            B("The triangle has the same perimeter, %d centimetres, and 3 equal sides. So how do we find one side?" % p,
              ask=ASK(ch, ai, "The triangle shares its %d centimetres equally among 3 sides. So we divide by 3." % p)),
            B("%d divided by 3 is %d." % (p, s), W("l2", "%d ÷ 3 = %d" % (p, s))),
            B("Each side of the triangle is %d centimetres." % s, ANS("a", "Side of triangle = %d cm" % s), MARK("a", "%d" % s)),
            B("Notice that %d is more than %d. The triangle has fewer sides to share the same perimeter, so each side is longer." % (s, a)),
            B("Check: 3 sides of %d make %d, the same as the square." % (s, p), W("c", "3 × %d = %d" % (s, p))),
        ]
        steps = [("Perimeter of the square.", "4 × %d = %d" % (a, p)), ("The triangle has the same perimeter, shared among 3 sides.", "%d ÷ 3 = %d" % (p, s)),
                 ("Each side of the triangle is %d cm." % s, None)]
        hints = ["Find the perimeter of the square first.", "Share that perimeter among the 3 equal sides of the triangle.",
                 "A similar one: a square of side 6 cm has perimeter 24 cm, so the triangle's side is 24 ÷ 3 = 8 cm."]
        diff = "Medium"
    return item("equi_" + mode, diff, text, cm(ans), ans, check, "Yes! That is %s." % cm(ans), slips, hints, steps, beats, board="geometry")


# ── 8. Isosceles perimeter: forwards and backwards ───────────────────────────

def iso_perim(r, i):
    mode = ["fwd", "fwd", "side", "side", "base", "base"][i % 6]
    e = r.randint(5, 30)
    b = r.randint(3, 2 * e - 1)
    if b == e:
        raise Bad("equilateral")
    p = 2 * e + b
    if mode == "fwd":
        text = pick(("ipf", i), [
            "An isosceles triangle has two equal sides of {e} cm each. Its third side is {b} cm. What is its perimeter?",
            "A triangular garden bed has two equal sides of {e} m each and a third side of {b} m. How much fencing goes all the way round it?",
        ]).format(e=e, b=b)
        u = "m" if "garden" in text else "cm"
        ans, check = F(p), F(e + e + b)
        show = lambda v: cm(v, u)
        slips = [slip("%d + %d" % (e, b), "That adds one equal side and the third side: {sum}. The equal side is there twice.", show),
                 slip("%d + %d + %d" % (e, b, b), "That doubles the other side: {sum}. The %d is the side that comes twice." % e, show),
                 slip("%d + %d + %d" % (e, e, e), "That takes all three sides as %d: {sum}. The third side is %d." % (e, b), show)]
        ch, ai = ask_order("ipf%d" % i, "%d, %d and %d" % (e, e, b), ["%d, %d and %d" % (e, b, b), "just %d and %d" % (e, b)])
        w = UNIT_WORD[u]
        beats = [
            B("An isosceles triangle has 2 equal sides of %d %s each, and a third side of %d. We want its perimeter." % (e, w, b),
              G("l1", "Isosceles: equal sides %d %s each, third side %d %s." % (e, u, b, u)), G("l2", "Perimeter = ?"),
              FIG("f1", {"kind": "polygon", "points": [[3.54, 0.0], [0.0, 10.0], [7.07, 10.0]], "edges": ["%d %s" % (e, u), "%d %s" % (b, u), "%d %s" % (e, u)], "note": "Perimeter = ?"})),
            B("The perimeter is the walk all the way round the triangle. So we need the length of every side."),
            B("What are the 3 sides?", ask=ASK(ch, ai, "The question says 2 equal sides of %d each. So the %d comes twice, and the third side once." % (e, e))),
            B("%d, %d and %d. The %d is there twice because it is the equal pair." % (e, e, b, e), W("l3", "Sides: %d %s, %d %s, %d %s" % (e, u, e, u, b, u), label=True)),
            B("Now add them. %d plus %d is %d, and %d plus %d is %d." % (e, e, 2 * e, 2 * e, b, p), W("l4", "%d + %d = %d" % (e, e, 2 * e)), W("l5", "%d + %d = %d" % (2 * e, b, p))),
            B("So the perimeter is %d %s." % (p, w), ANS("l6", "Perimeter = %d %s" % (p, u)), MARK("l6", "%d %s" % (p, u))),
            B("The slip to dodge is adding only %d and %d. That leaves out a side." % (e, b)),
            B("For a perimeter, list all the sides first, then add."),
        ]
        steps = [("The sides are %d, %d and %d." % (e, e, b), None), ("Add all three.", "%d + %d + %d = %d" % (e, e, b, p)), ("The perimeter is %d %s." % (p, u), None)]
        hints = ["An isosceles triangle has two equal sides.", "Write down all three sides before adding: the equal side comes twice.",
                 "A similar one: equal sides 7 cm and third side 4 cm give 7 + 7 + 4 = 18 cm."]
        diff = "Easy"
    elif mode == "side":
        u = "cm"
        text = pick(("ips", i), [
            "The perimeter of an isosceles triangle is {p} cm. Its third side, which is not equal to the others, is {b} cm. How long is each equal side?",
            "An isosceles triangle has a perimeter of {p} cm and a base of {b} cm. The other two sides are equal. How long is each of them?",
        ]).format(p=p, b=b)
        ans, check = F(e), F(p - b, 2)
        def side_check(v):
            return check_it(cm(v), "Check it: %d + %d + %d = %d, not %d." % (v, v, b, 2 * v + b, p))
        slips = [slip("%d − %d" % (p, b), "That is both equal sides together: {sum}. Each one is half of it.", cm),
                 slip("%d ÷ 3" % p, "That shares the perimeter among 3 equal sides: {sum}. Only two sides are equal here.", cm)
                 if p % 3 == 0 and F(p, 3) != e else side_check(e + 3),
                 slip("%d ÷ 2" % p, "That halves the whole perimeter without taking away the base first: {sum}.", cm)
                 if p % 2 == 0 else side_check(e + 5)]
        ch, ai = ask_order("ips%d" % i, "%d − %d = %d" % (p, b, p - b), ["%d + %d = %d" % (p, b, p + b), "%d ÷ 3" % p])
        beats = [
            B("An isosceles triangle has a perimeter of %d centimetres, and its base is %d. How long is each equal side?" % (p, b),
              G("l1", "Isosceles triangle: perimeter %d cm, base %d cm." % (p, b)), G("l2", "Each equal side = ?"),
              FIG("f1", {"kind": "polygon", "points": [[3.54, 0.0], [0.0, 10.0], [7.07, 10.0]], "edges": ["?", "%d cm" % b, "?"], "note": "Perimeter = %d cm" % p})),
            B("The perimeter is the base and the two equal sides together.", W("r", "side + side + base = perimeter", label=True)),
            B("So what do the two equal sides make together?", ask=ASK(ch, ai, "Take the base out of the perimeter. What is left is the two equal sides.")),
            B("%d minus %d is %d. That is both equal sides together." % (p, b, p - b), W("l3", "%d − %d = %d" % (p, b, p - b))),
            B("Each equal side is half of %d, which is %d." % (p - b, e), W("l4", "%d ÷ 2 = %d" % (p - b, e))),
            B("So each equal side is %d centimetres." % e, ANS("a", "Each equal side = %d cm" % e), MARK("a", "%d cm" % e)),
            B("Check: %d plus %d plus %d makes %d." % (e, e, b, p), W("c", "%d + %d + %d = %d" % (e, e, b, p))),
            B("Take the odd side away first, then share what is left between the two equal sides."),
        ]
        steps = [("Take the base away from the perimeter.", "%d − %d = %d" % (p, b, p - b)), ("The two equal sides share this.", "%d ÷ 2 = %d" % (p - b, e)),
                 ("Each equal side is %d cm." % e, None)]
        hints = ["Perimeter = equal side + equal side + base.", "Take the base away from the perimeter, then halve.",
                 "A similar one: perimeter 20 cm, base 6 cm. 20 − 6 = 14, and half of 14 is 7 cm."]
        diff = "Medium"
    else:
        u = "cm"
        text = pick(("ipb", i), [
            "The perimeter of an isosceles triangle is {p} cm. Each of its two equal sides is {e} cm. How long is the third side?",
            "A wire {p} cm long is bent into an isosceles triangle whose two equal sides are {e} cm each. How long is the third side?",
        ]).format(p=p, e=e)
        ans, check = F(b), F(p - e - e)
        v = b + 10 if b + 10 not in (p - e, 2 * e) else b + 1
        slips = [slip("%d − %d" % (p, e), "That takes away only one equal side: {sum}. There are two sides of %d cm." % e, cm),
                 slip("%d + %d" % (e, e), "That is the two equal sides together: {sum}. The third side is what is left of %d cm." % p, cm),
                 check_sum(cm, v, [e, e], p, "Take %d away from %d again." % (2 * e, p))]
        ch, ai = ask_order("ipb%d" % i, "%d + %d = %d" % (e, e, 2 * e), ["just %d" % e, "%d × 3 = %d" % (e, 3 * e)])
        beats = [
            B("An isosceles triangle has a perimeter of %d centimetres. Each equal side is %d. How long is the third side?" % (p, e),
              G("l1", "Isosceles triangle: perimeter %d cm, equal sides %d cm." % (p, e)), G("l2", "Third side = ?"),
              FIG("f1", {"kind": "polygon", "points": [[3.54, 0.0], [0.0, 10.0], [7.07, 10.0]], "edges": ["%d cm" % e, "?", "%d cm" % e], "note": "Perimeter = %d cm" % p})),
            B("The perimeter is all three sides together. Two of them are %d each." % e, W("r", "side + side + third side = perimeter", label=True)),
            B("What do the two equal sides make together?", ask=ASK(ch, ai, "There are two sides of %d, so add %d and %d." % (e, e, e))),
            B("%d plus %d is %d." % (e, e, 2 * e), W("l3", "%d + %d = %d" % (e, e, 2 * e))),
            B("The third side is what is left: %d minus %d is %d." % (p, 2 * e, b), W("l4", "%d − %d = %d" % (p, 2 * e, b))),
            B("So the third side is %d centimetres." % b, ANS("a", "Third side = %d cm" % b), MARK("a", "%d cm" % b)),
            B("Check: %d plus %d plus %d makes %d." % (e, e, b, p), W("c", "%d + %d + %d = %d" % (e, e, b, p))),
            B("The equal side counts twice. Take both away from the perimeter."),
        ]
        steps = [("The two equal sides together.", "%d + %d = %d" % (e, e, 2 * e)), ("Take them away from the perimeter.", "%d − %d = %d" % (p, 2 * e, b)),
                 ("The third side is %d cm." % b, None)]
        hints = ["The perimeter is the three sides added.", "Two sides are %d cm each. Take both away from %d cm." % (e, p),
                 "A similar one: perimeter 25 cm, equal sides 9 cm. 25 − 18 = 7 cm."]
        diff = "Medium"
    return item("iso_perim_" + mode, diff, text, cm(ans, u), ans, check, "Yes! %d + %d + %d = %d." % (e, e, b, p), slips, hints, steps, beats, board="geometry")


# ── 9. Area of a triangle ────────────────────────────────────────────────────

def tri_area(r, i):
    mode = ["bh", "bh", "bh", "legs", "legs", "back", "back"][i % 7]
    b = r.randint(4, 30)
    h = r.randint(3, 20)
    if (b * h) % 2:
        raise Bad("odd")
    A = F(b * h, 2)
    if mode == "bh":
        text = pick(("tab", i), [
            "A triangle has a base of {b} cm and a height of {h} cm. What is its area?",
            "A triangular sail has a base of {b} m and a height of {h} m. How much cloth is in the sail?",
            "Triangle XYZ has base YZ = {b} cm and a height of {h} cm from X to YZ. What is the area of triangle XYZ?",
        ]).format(b=b, h=h)
        u = "m" if "sail" in text else "cm"
        ans, check = A, F(b, 2) * h
        show = lambda v: sq(v, u)
        slips = [slip("%d × %d" % (b, h), "That is the rectangle round the triangle: {sum}. The triangle is only half of it.", show),
                 slip("%d + %d" % (b, h), "That adds the base and the height: {sum}. Area needs base × height, then half.", show),
                 slip("(%d + %d) ÷ 2" % (b, h), "That adds the base and the height, then halves: {sum}. Multiply %d × %d first, then halve." % (b, h), show)
                 if F(b + h, 2) != A and (b + h) % 2 == 0 else
                 check_it(show(A + 10), "Check it: %s × 2 = %s, not %d × %d = %d." % (fx(A + 10), fx(2 * (A + 10)), b, h, b * h))]
        ch, ai = ask_order("tab%d" % i, "half of it", ["all of it", "a quarter of it"])
        w = UNIT_WORD[u]
        beats = [
            B("The triangle has a base of %d %s and a height of %d. We want its area, the space inside it." % (b, w, h),
              G("l1", "Triangle: base %d %s, height %d %s. Area = ?" % (b, u, h, u)),
              FIG("f1", {"kind": "triangle", "shape": "scalene", "sides": {"bc": "%d %s" % (b, u)}, "height": "%d %s" % (h, u), "note": "Area = ?"})),
            B("Here is a neat trick. Draw a rectangle round the triangle, with the same base and the same height.",
              FIG("f2", {"kind": "triangle", "shape": "scalene", "sides": {"bc": "%d %s" % (b, u)}, "height": "%d %s" % (h, u), "enclose": True})),
            B("How much of that rectangle does the triangle fill?", ask=ASK(ch, ai, "Cut the rectangle along the triangle's sides. The leftover pieces fit exactly on top of the triangle. So the triangle is half.")),
            B("Half of it. So first we find the rectangle. %d times %d is %d." % (b, h, b * h), W("l2", "%d × %d = %d" % (b, h, b * h))),
            B("The triangle is half of the rectangle, and half of %d is %s." % (b * h, fx(A)), W("l3", "%d ÷ 2 = %s" % (b * h, fx(A)))),
            B("Area is measured in little squares, so it is %s square %s." % (fx(A), w), ANS("l4", "Area = %s" % sq(A, u)), MARK("l4", sq(A, u))),
            B("So for a triangle's area: base times height, then half. And always give it in square units."),
        ]
        steps = [("Base × height gives the rectangle round the triangle.", "%d × %d = %d" % (b, h, b * h)), ("The triangle is half of it.", "%d ÷ 2 = %s" % (b * h, fx(A))),
                 ("The area is %s." % sq(A, u), None)]
        hints = ["A triangle is half of the rectangle with the same base and height.", "Multiply the base by the height, then halve.",
                 "A similar one: base 6 cm, height 4 cm. 6 × 4 = 24, and half of 24 is 12 sq cm."]
        diff = "Medium"
    elif mode == "legs":
        u = "cm"
        text = pick(("tal", i), [
            "A right-angled triangle has the two sides that make the right angle equal to {b} cm and {h} cm. What is its area?",
            "A set square is a right-angled triangle. The two edges that meet at the right angle are {b} cm and {h} cm long. What is its area?",
        ]).format(b=b, h=h)
        ans, check = A, F(h, 2) * b
        assert 2 * b * h != A
        slips = [slip("%d × %d" % (b, h), "That is the rectangle made by two of these triangles: {sum}. One triangle is half.", sq),
                 slip("%d + %d" % (b, h), "That adds the two sides: {sum}. For area, multiply them and then halve.", sq),
                 slip("%d × %d × 2" % (b, h), "That doubles instead of halving: {sum}. The triangle is half of the rectangle.", sq)]
        ch, ai = ask_order("tal%d" % i, "%d × %d = %d" % (b, h, b * h), ["%d + %d = %d" % (b, h, b + h), "%d − %d" % (max(b, h), min(b, h))])
        ch2, ai2 = ask_order("tam%d" % i, "half of %d" % (b * h), ["%d" % (b * h), "twice %d" % (b * h)])
        beats = [
            B("A right-angled triangle has sides of %d centimetres and %d centimetres meeting at the right angle. We want its area." % (b, h),
              G("l1", "Right-angled triangle, sides %d cm and %d cm. Area = ?" % (b, h)),
              FIG("f1", {"kind": "polygon", "points": [[0, 0], [0, 7.5], [10, 7.5]], "rightAngles": [1], "edges": ["%d cm" % h, "%d cm" % b, None], "note": "Area = ?"})),
            B("Put 2 of these triangles together and they make a rectangle, %d by %d." % (b, h),
              FIG("f2", {"kind": "polygon", "points": [[0, 0], [10, 0], [10, 7.5], [0, 7.5]], "dashed": [{"from": 0, "to": 2}], "edges": [None, "%d cm" % h, "%d cm" % b, None], "note": "Two of the triangles make a rectangle"})),
            B("What is the area of that rectangle?", ask=ASK(ch, ai, "The area of a rectangle is its length times its breadth. Adding gives a length, not the space inside.")),
            B("%d times %d is %d. That is the whole rectangle." % (b, h, b * h), W("l2", "%d × %d = %d" % (b, h, b * h))),
            B("Our triangle is one of the two equal halves. So what is its area?", ask=ASK(ch2, ai2, "Two equal triangles fill the rectangle. So one triangle is half of %d." % (b * h))),
            B("Half of %d is %s." % (b * h, fx(A)), W("l3", "%d ÷ 2 = %s" % (b * h, fx(A)))),
            B("The area of the triangle is %s square centimetres." % fx(A), ANS("l4", "Area = %s" % sq(A)), MARK("l4", sq(A))),
            B("For a right-angled triangle: multiply the two sides at the right angle, then halve."),
        ]
        steps = [("Two such triangles make a rectangle.", "%d × %d = %d" % (b, h, b * h)), ("One triangle is half of it.", "%d ÷ 2 = %s" % (b * h, fx(A))),
                 ("The area is %s." % sq(A), None)]
        hints = ["Two copies of a right-angled triangle make a rectangle.", "Multiply the two sides at the right angle, then halve.",
                 "A similar one: sides 6 cm and 8 cm. 6 × 8 = 48, and half of 48 is 24 sq cm."]
        diff = "Medium"
    else:
        u = "cm"
        text = pick(("tak", i), [
            "The area of a triangle is {A} sq cm and its base is {b} cm. What is its height?",
            "A triangular piece of paper has an area of {A} sq cm. Its base is {b} cm. How tall is it, from the base to the top corner?",
        ]).format(A=fx(A), b=b)
        ans, check = F(h), 2 * A / b
        q = A / b
        assert terminating(q) and q != h
        slips = [slip("%s ÷ %d" % (fx(A), b), "That divides the area by the base but forgets the half: {sum}. Base × height is twice the area.", cm),
                 slip("%s × 2" % fx(A), "That is the rectangle round the triangle, base × height: {sum}. Divide it by the base.", cm),
                 slip("%s − %d" % (fx(A), b), "That takes the base away from the area: {sum}. Area and length cannot be subtracted.", cm)
                 if A - b > 0 and A - b != h else
                 check_it(cm(h + 5), "Check it: %d × %d ÷ 2 = %s, not %s." % (b, h + 5, fx(F(b * (h + 5), 2)), fx(A)))]
        ch, ai = ask_order("tak%d" % i, "%s × 2 = %s" % (fx(A), fx(2 * A)), ["%s ÷ 2" % fx(A), "%s − %d" % (fx(A), b)])
        beats = [
            B("A triangle has an area of %s square centimetres and a base of %d. What is its height?" % (fx(A), b),
              G("l1", "Triangle: area %s sq cm, base %d cm. Height = ?" % (fx(A), b)),
              FIG("f1", {"kind": "triangle", "shape": "scalene", "sides": {"bc": "%d cm" % b}, "height": "?", "note": "Area = %s sq cm" % fx(A)})),
            B("A triangle is half of the rectangle with the same base and height. So base times height is twice the area.",
              W("r", "base × height = 2 × area", label=True)),
            B("So what is base times height here?", ask=ASK(ch, ai, "The triangle is only half of the rectangle. To get the whole rectangle, double the area.")),
            B("%s times 2 is %s." % (fx(A), fx(2 * A)), W("l2", "%s × 2 = %s" % (fx(A), fx(2 * A)))),
            B("The base is %d, so the height is %s divided by %d, which is %d." % (b, fx(2 * A), b, h), W("l3", "%s ÷ %d = %d" % (fx(2 * A), b, h))),
            B("So the height is %d centimetres." % h, ANS("a", "Height = %d cm" % h), MARK("a", "%d cm" % h)),
            B("Check: %d times %d is %d, and half of it is %s, the area." % (b, h, b * h, fx(A)), W("c", "%d × %d ÷ 2 = %s" % (b, h, fx(A)))),
            B("Going backwards from the area: double it first, then divide by the base."),
        ]
        steps = [("Base × height is twice the area.", "%s × 2 = %s" % (fx(A), fx(2 * A))), ("Divide by the base.", "%s ÷ %d = %d" % (fx(2 * A), b, h)),
                 ("The height is %d cm." % h, None)]
        hints = ["Area of a triangle = half of base × height.", "Double the area to get base × height, then divide by the base.",
                 "A similar one: area 12 sq cm, base 6 cm. 12 × 2 = 24, and 24 ÷ 6 = 4 cm."]
        diff = "Hard"
    return item("tri_area_" + mode, diff, text, (sq(ans, u) if mode != "back" else cm(ans)), ans, check, "Yes! That is right.", slips, hints, steps, beats, board="geometry")


# ── 10. Which lengths cannot make a triangle? ────────────────────────────────

def ok_tri(s):
    a, b, c = sorted(s)
    return a + b > c


def cannot_be(r, i):
    bad = None
    sets = []
    while len(sets) < 3:
        a, b = r.randint(3, 12), r.randint(3, 12)
        c = r.randint(max(a, b) + 1, a + b - 1) if a + b - 1 > max(a, b) else None
        if c is None:
            continue
        s = tuple(sorted((a, b, c)))
        if ok_tri(s) and s not in sets:
            sets.append(s)
    a, b = r.randint(2, 9), r.randint(2, 9)
    c = a + b + (0 if i % 2 == 0 else r.randint(1, 3))
    bad = tuple(sorted((a, b, c)))
    if bad in sets or ok_tri(bad):
        raise Bad("overlap")
    brute = [s for s in sets + [bad] if not ok_tri(s)]
    assert brute == [bad]
    fmt = lambda s: "%d cm, %d cm, %d cm" % s
    text = [
        "Which of these sets of three lengths can not be the three sides of a triangle?",
        "Arjun has sticks of many lengths. With which of these sets of three sticks can he NOT make a triangle?",
        "Three sides of a triangle are to be chosen. Which set of lengths will NOT make a triangle?",
        "Priya wants to draw a triangle with the three side lengths given. For which set is it impossible?",
        "A carpenter joins three wooden strips end to end to make a triangular frame. Which set of strips can NOT be used?",
        "Which set of three lengths can never be the three sides of one triangle?",
    ][i % 6]
    slips = [(fmt(s), "These can make a triangle: %d + %d = %d, which is more than %d." % (s[0], s[1], s[0] + s[1], s[2])) for s in sets]

    def lesson(options):
        L = [o for o in options]
        lines = [G("l1", "Which lengths CANNOT be the sides of a triangle?")] + [G("l%s" % "abcd"[k], "%s: %s" % ("ABCD"[k], L[k])) for k in range(4)]
        beats = [B("Here are 4 sets of lengths. 3 sets can be the sides of a triangle. One set cannot. Let's find it.", *lines),
                 B("Think of 3 sticks. Lay the longest one flat. The 2 shorter ones rise up from its ends, and they must meet. They can only meet if together they are longer than the long stick."),
                 B("So here is the test: add the 2 shorter lengths, and compare with the longest.", W("l2", "2 shorter sides together > longest side", label=True))]
        if bad[0] + bad[1] != bad[2]:
            ch0, ai0 = ask_order("cba%d" % i, "longer than the longest", ["shorter than the longest"])
            beats.append(B("For a triangle, the two shorter sides together must be what?", ask=ASK(
                ch0, ai0, "The two short sticks have to reach each other above the long stick. Together they must be longer than it.")))
        for k in range(4):
            s = tuple(int(t.split()[0]) for t in L[k].split(", "))
            s = tuple(sorted(s))
            x, y, z = s
            if ok_tri(s):
                beats.append(B("%s: %d plus %d is %d, more than %d. Fine." % ("ABCD"[k], x, y, x + y, z), W("t%d" % k, "%d + %d = %d > %d" % (x, y, x + y, z))))
            elif x + y == z:
                ch, ai = ask_order("cb%d" % i, "no, they would lie flat", ["yes, %d is enough" % z])
                beats.append(B("%s: %d plus %d is %d, and the longest side is also %d. Can these 3 make a triangle?" % ("ABCD"[k], x, y, x + y, z),
                               W("t%d" % k, "%d + %d = %d" % (x, y, x + y)),
                               ask=ASK(ch, ai, "The 2 short sticks together are exactly as long as the long one. They can only lie flat on top of it. No triangle rises up.")))
                beats.append(B("They lie flat. Equal is not enough: the 2 short sides must be longer than the long side.", STRIKE("l%s" % "abcd"[k], "%s: %s" % ("ABCD"[k], L[k]))))
            else:
                beats.append(B("%s: %d plus %d is %d, less than %d. The two short sticks cannot reach each other." % ("ABCD"[k], x, y, x + y, z),
                               W("t%d" % k, "%d + %d = %d < %d" % (x, y, x + y, z)), STRIKE("l%s" % "abcd"[k], "%s: %s" % ("ABCD"[k], L[k]))))
        beats.append(B("So the set that cannot make a triangle is %d, %d and %d centimetres." % bad, ANS("l7", "%s cannot make a triangle" % fmt(bad)), MARK("l7", fmt(bad))))
        beats.append(B("The trap is the equal case. More than: yes. Only equal to: no."))
        return beats

    x, y, z = bad
    return item("cannot_be", "Medium" if i % 2 else "Hard", text, fmt(bad), z, max(brute[0]), "Yes! %d + %d = %d, which is not more than %d." % (x, y, x + y, z),
                slips,
                ["Think of three sticks. When can the two shorter sticks meet above the longest one?",
                 "Add the two shorter lengths. For a triangle, the total must be MORE than the longest length.",
                 "A similar one: 3 cm, 4 cm, 8 cm. 3 + 4 = 7, which is less than 8, so no triangle."],
                [("Test each set: the two shorter sides together must be longer than the longest side.", None),
                 ("For %s:" % fmt(bad), "%d + %d = %d" % (x, y, x + y)),
                 ("%d is not more than %d, so these lengths cannot make a triangle." % (x + y, z), None)],
                lesson, board="geometry")


# ── 11. How many triangles from four sticks? ─────────────────────────────────

def sticks(r, i):
    ls = sorted(r.sample(range(2, 16), 4))
    picks = list(combinations(ls, 3))
    good = [p for p in picks if ok_tri(p)]
    n = len(good)
    if n in (0, 4) and i % 2 == 0:
        raise Bad("dull")
    if not any(p[0] + p[1] == p[2] for p in picks) and i % 2 == 0:
        raise Bad("want an equal case")
    check = sum(1 for p in combinations(ls, 3) if max(p) < sum(p) - max(p))
    name = pick(("stk", i), ["Jay", "Meera", "Kabir", "Ananya"])
    text = "%s has four sticks of lengths %s cm. %s picks three sticks at a time to make a triangle. How many different triangles can be made?" % (
        name, ", ".join(str(v) for v in ls[:3]) + " and " + str(ls[3]), "She" if name in ("Meera", "Ananya") else "He")
    slips = []
    for v in [4, n + 1, n - 1, 3, 2, 1, 0]:
        if v == n or v < 0 or v > 4 or str(v) in [x[0] for x in slips]:
            continue
        extra = abs(v - n)
        picks_word = "%d pick%s" % (extra, "" if extra == 1 else "s")
        if v == 4:
            slips.append(slip("%d + %d" % (n, extra), "That counts all 4 ways to pick 3 sticks, even the %s that do%s not pass the test: {sum}. Not every pick closes into a triangle." % (
                picks_word, "es" if extra == 1 else ""), str))
        elif v > n:
            slips.append(slip("%d + %d" % (n, extra), "That also counts %s that do%s not pass the test, where the two short sticks only equal or fall short of the long one: {sum}." % (
                picks_word, "es" if extra == 1 else ""), str))
        else:
            slips.append(slip("%d − %d" % (n, extra), "That misses %s that pass%s the test: {sum}. Check every pick again." % (picks_word, "es" if extra == 1 else ""), str))
        if len(slips) == 3:
            break
    ch, ai = ask_order("stk%d" % i, "4 ways", ["3 ways", "12 ways"])
    beats = [
        B("%s has 4 sticks. We pick 3 at a time to make a triangle. How many different triangles?" % name,
          G("l1", "Sticks: %s cm. Pick 3 for a triangle." % ", ".join(str(v) for v in ls)), G("l2", "How many different triangles?")),
        B("First list every way to pick 3 sticks. Then test each pick, because not every pick closes into a triangle."),
        B("Picking 3 sticks out of 4 is the same as leaving 1 stick out. How many ways are there?",
          ask=ASK(ch, ai, "Each time, exactly 1 stick stays behind. There are 4 sticks that could stay behind, so there are 4 ways.")),
        B("4 ways. Here they are, in order.", *[W("p%d" % (k + 1), ", ".join(str(v) for v in p), label=True) for k, p in enumerate(picks)]),
    ]
    first = True
    for k, p in enumerate(picks):
        x, y, z = p
        lead = "The test: the 2 shorter sticks together must be longer than the longest. " if first else ""
        first = False
        pid = "p%d" % (k + 1)
        ptxt = ", ".join(str(v) for v in p)
        if x + y > z:
            beats.append(B(lead + "%d plus %d is %d, more than %d. A triangle." % (x, y, x + y, z), W("t%d" % k, "%d + %d = %d > %d" % (x, y, x + y, z)), MARK(pid, ptxt)))
        elif x + y == z:
            beats.append(B(lead + "%d plus %d is exactly %d. They would lie flat, so no triangle." % (x, y, z), W("t%d" % k, "%d + %d = %d" % (x, y, z)), STRIKE(pid, ptxt)))
        else:
            beats.append(B(lead + "%d plus %d is %d, less than %d. The sticks cannot reach." % (x, y, x + y, z), W("t%d" % k, "%d + %d = %d < %d" % (x, y, x + y, z)), STRIKE(pid, ptxt)))
    word = "triangle" if n == 1 else "triangles"
    beats.append(B("Count the picks that passed. That makes %d." % n, ANS("a", "%d %s" % (n, word)), MARK("a", "%d %s" % (n, word))))
    beats.append(B("List in order, test every pick, and watch for the one where the short sticks only just equal the long one."))
    return item("sticks", "Hard", text, str(n), F(n), F(check), "Yes! %d of the 4 picks pass the test." % n, slips,
                ["List every way to pick 3 of the 4 sticks: there are 4 ways.",
                 "Test each pick: the two shorter sticks together must be longer than the longest.",
                 "A similar one: sticks 2, 3, 4 and 6. Picks 2,3,4 and 3,4,6 pass; 2,3,6 and 2,4,6 do not. So 2 triangles."],
                [("The 4 ways to pick 3 sticks:", None)] + [("%s:" % ", ".join(str(v) for v in p), "%d + %d = %d" % (p[0], p[1], p[0] + p[1])) for p in picks]
                + [("%d pick%s pass%s the test." % (n, "" if n == 1 else "s", "es" if n == 1 else ""), None)],
                beats, board="geometry")


def build():
    USED_RATIOS.clear()
    out = []
    out += generate("third_angle", 7, third_angle, NODE)
    out += generate("ratio_tri", 7, ratio_tri, NODE)
    out += generate("iso_base", 6, iso_base, NODE)
    out += generate("iso_vertex", 5, iso_vertex, NODE)
    out += generate("right_tri", 6, right_tri, NODE)
    out += generate("iso_which", 5, iso_which, NODE)
    out += generate("equi", 6, equi, NODE)
    out += generate("iso_perim", 6, iso_perim, NODE)
    out += generate("tri_area", 7, tri_area, NODE)
    out += generate("cannot_be", 6, cannot_be, NODE)
    out += generate("sticks", 4, sticks, NODE)
    return out
