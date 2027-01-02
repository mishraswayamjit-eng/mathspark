"""Grade 5 Triangles: Easy, Medium and Hard questions (round two, G5C), computed here.

The Grade 5 Triangles pool had only 13 servable questions and no servable Easy ones. These
cover the kinds of triangle question the paper asks: the angle sum (with a right angle, with
relations, in a ratio, with a letter), isosceles twins both ways, exterior angles, the
triangle inequality (how many lengths, the greatest length), naming a triangle from its
angles with the reason, perimeters (equilateral, isosceles, a side written with a letter)
and areas (half the rectangle, a height from the area).

Each type function draws clean numbers, computes the answer exactly, builds each wrong choice
as a slip (text, note, calc): `calc` is the slip's arithmetic with the question's numbers,
which the build recomputes from the string (examlib.strict_problems). A word choice (a
triangle's name) has calc None and a note that says truly why the name does not fit. The
answer is re-derived a second way and asserted, and the figure is checked (three angles
make 180, the sides close up).

The lessons follow the shapes the geometry board reads (design/living-maths/boards/geometry.md
and triangles-angles-round2.md): a triangle figure with two angles and a "?" for the angle sum,
an isosceles figure with its top angle, a right-angled figure with its two short sides for the
area, "ratio a : b : c" and "Angles: x, 3x, x + 20" for equal parts, "exterior angle" with
"differ by", "Third side = equal side + k" with a perimeter, and "Base b cm, height h cm" with
"½ × b × h" for a height found from the area.
"""
from fractions import Fraction as F

from examlib import ASK, B, FIG, MARK, NOTE, Retry, W, item, n, need, numbers_of, person, retry_unless

NODE = "gr5_triangles"


def deg(x):
    need(F(x).denominator == 1, "whole degrees only: %s" % x)
    return "%d°" % x


def cm(x, u="cm"):
    return "%s %s" % (n(x), u)


def sq(x, u="cm"):
    return "%s sq %s" % (n(x), u)


UNIT = {"cm": "centimetres", "m": "metres"}


def guard(ans, wrong):
    """A wrong choice's note must never state the keyed answer: draw other numbers if one would."""
    a = {abs(v) for v in numbers_of(ans)}
    for w in wrong:
        if a & {abs(v) for v in numbers_of(w[1])}:
            raise Retry()


def tri(angles=None, sides=None, shape="scalene", height=None):
    spec = {"kind": "triangle", "shape": shape}
    if angles:
        spec["angles"] = angles
    if sides:
        spec["sides"] = sides
    if height:
        spec["height"] = height
    return FIG("f1", spec)


RULE = "Angles of a triangle add up to 180°"


def short(*vals):
    """Each value ends as a decimal of at most two places (so a slip can be written as a choice)."""
    return all((F(v) * 100).denominator == 1 for v in vals)


# ══ EASY ═════════════════════════════════════════════════════════════════════

# ── E1. A right-angled triangle: the angle left over ─────────────────────────

def e_right_third(rng, k):
    tpl = "abc"[k % 3]
    a = rng.choice(range(14, 77))
    retry_unless(a != 45)
    ans_v = 90 - a
    need(ans_v + a + 90 == 180 and 180 - 90 - a == ans_v, "right third two ways")
    name, he, his, him = person(rng)
    if tpl == "a":
        q = ("A ladder leans against a wall. The wall stands at a right angle to the flat ground, and the ladder "
             "makes an angle of %d° with the ground. What angle does the ladder make with the wall?" % a)
        what = "ladder and wall"
    elif tpl == "b":
        q = ("%s's wooden ramp is a right-angled triangle: its upright back meets the ground at a right angle. "
             "The slope meets the ground at %d°. What is the angle at the top, between the slope and the upright back?" % (name, a))
        what = "top of the ramp"
    else:
        q = ("A kite string is tied to a peg in the ground and runs up to a straight pole. The pole stands at a right angle "
             "to the ground, and the string makes %d° with the ground. What angle does the string make with the pole?" % a)
        what = "string and pole"
    ans = deg(ans_v)
    wrong = [
        (deg(180 - a), "This takes %d° from 180° but forgets the right angle, which takes up 90° of the 180° too." % a, "180 − %d" % a),
        (deg(90), "This is the two angles other than the right angle together. The %d° angle is one of them." % a, "180 − 90"),
        (deg(360 - 90 - a), "This uses 360°, the angles round a point. The three angles of a triangle add up to 180°.", "360 − 90 − %d" % a),
        (deg(90 + a), "This adds the right angle and the %d° angle. The angle we want is what is left of 180°." % a, "90 + %d" % a),
    ]
    guard(ans, wrong)
    hints = [
        "The wall, the ground and the %s make a triangle, and one of its angles is the right angle." % ("ladder" if tpl == "a" else "slope" if tpl == "b" else "string"),
        "The three angles add up to 180°. Two of them are 90° and %d°." % a,
        "A similar one: a right-angled triangle with an angle of 30° has 180 − 90 − 30 = 60° as its third angle.",
    ]
    steps = [
        "The triangle has a right angle (90°) and an angle of %d°." % a,
        "The two known angles add up to 90 + %d = %d." % (a, 90 + a),
        "Third angle = 180 − %d = %d." % (90 + a, ans_v),
        "So the angle is %s." % ans,
    ]
    beats = [
        B("A triangle with a right angle, and an angle of %d degrees. We want the angle between the %s." % (a, what),
          W("q", "Right angle 90°, and %d°. Third angle?" % a, "given", True),
          W("q2", "Angle between the %s = ?" % what, label=True)),
        B("Here is the triangle. The square corner is the right angle, 90 degrees.",
          tri(angles={"a": "?", "b": "90°", "c": deg(a)}, shape="right")),
        B("The three angles of every triangle add up to 180 degrees. Which sum gives the third angle?",
          W("r", RULE, label=True),
          ask=ASK(["180 − 90 − %d" % a, "180 − %d" % a, "90 + %d" % a], 0,
                  "Both known angles take up room in the 180 degrees, the right angle too.", rot=k)),
        B("The two angles we know: 90 plus %d is %d." % (a, 90 + a), W("s1", "90 + %d = %d" % (a, 90 + a)), NOTE("s1", "= %d" % (90 + a), "two known")),
        B("What is left of 180: 180 minus %d is %d." % (90 + a, ans_v), W("s2", "180 − %d = %d" % (90 + a, ans_v))),
        B("So the angle between the %s is %d degrees." % (what, ans_v),
          W("ans", "Angle = %s" % ans, "answer", True), MARK("ans", ans)),
        B("Check: 90 plus %d plus %d is 180." % (a, ans_v), W("c1", "90 + %d + %d = 180" % (a, ans_v))),
        B("So in a right-angled triangle, the other two angles always share 90 degrees. Here that leaves %d degrees." % ans_v),
    ]
    note = "Yes! 180 − 90 − %d = %d, so the angle is %s." % (a, ans_v, ans)
    return tpl, item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=("e1", a))


# ── E2. Isosceles: each base angle from the top angle ────────────────────────

def e_iso_base(rng, k):
    tpl = "ab"[k % 2]
    top = rng.choice(range(24, 141, 2))
    retry_unless(top != 60)
    base = (180 - top) // 2
    need(top + 2 * base == 180 and (180 - top) / 2 == base, "iso base two ways")
    name, he, his, him = person(rng)
    if tpl == "a":
        q = ("The front of a hut's roof is an isosceles triangle: its two sloping sides are equal. The angle at the top "
             "of the roof is %d°. What is each of the two angles at the bottom of the roof?" % top)
    else:
        q = ("%s folds a square scarf into an isosceles triangle with two equal sides. The angle between the two equal "
             "sides is %d°. What is each of the other two angles?" % (name, top))
    ans = deg(base)
    wrong = [
        (deg(180 - top), "This is both equal angles together. They share it equally, so halve it.", "180 − %d" % top),
        (deg(top // 2), "This halves the top angle. Each equal angle is half of what is left of 180° after the top angle.", "%d ÷ 2" % top),
        (deg((360 - top) // 2), "This shares 360° instead of 180°. The angles of a triangle add up to 180°.", "(360 − %d) ÷ 2" % top),
        (deg(top), "This makes the other angles the same as the top angle. It is the two angles at the ends of the third side that are equal.", "%d" % top),
    ]
    guard(ans, wrong)
    hints = [
        "In an isosceles triangle, the two angles opposite the equal sides are equal.",
        "Take the %d° angle from 180°, then share what is left between the two equal angles." % top,
        "A similar one: if the top angle is 40°, each of the others is (180 − 40) ÷ 2 = 70°.",
    ]
    steps = [
        "The three angles add up to 180°.",
        "The two equal angles together = 180 − %d = %d." % (top, 180 - top),
        "Each equal angle = %d ÷ 2 = %d." % (180 - top, base),
        "So each angle is %s." % ans,
    ]
    beats = [
        B("An isosceles triangle with a top angle of %d degrees. We want each of the two equal angles." % top,
          W("q", "Isosceles: top angle %d°. Each equal angle = ?" % top, "given", True)),
        B("Here it is. The two sides from the top are equal, so the two angles at the bottom are twins.",
          tri(angles={"a": deg(top), "b": "?", "c": "?"}, shape="isosceles")),
        B("The three angles add up to 180 degrees. What do the two equal angles make together?",
          W("r", RULE, label=True),
          ask=ASK(["180 − %d" % top, "180 + %d" % top, "%d ÷ 2" % top], 0,
                  "The top angle takes its share of the 180 first; the twins share the rest.", rot=k)),
        B("180 minus %d is %d. That is both equal angles together." % (top, 180 - top),
          W("s1", "180 − %d = %d" % (top, 180 - top)), NOTE("s1", "= %d" % (180 - top), "both twins")),
        B("They are equal, so halve it: %d divided by 2 is %d." % (180 - top, base), W("s2", "%d ÷ 2 = %d" % (180 - top, base))),
        B("So each of the two equal angles is %d degrees." % base, W("ans", "Each equal angle = %s" % ans, "answer", True), MARK("ans", ans)),
        B("Check: %d plus %d plus %d is 180." % (top, base, base), W("c1", "%d + %d + %d = 180" % (top, base, base))),
        B("So for isosceles twins: take the odd angle from 180, then halve. Here each is %d degrees." % base),
    ]
    note = "Yes! (180 − %d) ÷ 2 = %d, so each angle is %s." % (top, base, ans)
    return tpl, item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=("e2", top))


# ── E3. An exterior angle from the two far angles ────────────────────────────

def e_exterior(rng, k):
    tpl = "ab"[k % 2]
    p = rng.choice(range(25, 80))
    qa = rng.choice(range(25, 80))
    retry_unless(p != qa and p + qa < 160 and p + qa > 95)
    ext = p + qa
    inner = 180 - ext
    need(ext == 180 - (180 - p - qa), "exterior two ways")
    if tpl == "a":
        q = ("In triangle PQR, the side QR is made longer beyond R to a point S. Angle P is %d° and angle Q is %d°. "
             "What is the exterior angle PRS?" % (p, qa))
        A, Bn = "angle P", "angle Q"
    else:
        q = ("A triangular flag is pinned to a straight pole. Two of its angles, away from the pole corner, are %d° and %d°. "
             "The pole carries on past that corner in a straight line. What is the exterior angle at that corner?" % (p, qa))
        A, Bn = "the %d° angle" % p, "the %d° angle" % qa
    ans = deg(ext)
    wrong = [
        (deg(inner), "This is the inside angle at that corner. The exterior angle sits next to it on the straight line.", "180 − %d − %d" % (p, qa)),
        (deg(180 - p), "This takes only the %d° angle from 180°. The exterior angle equals both far angles added together." % p, "180 − %d" % p),
        (deg(360 - ext), "This takes the two angles from 360°. The exterior angle is the two far angles added together.", "360 − %d − %d" % (p, qa)),
    ]
    guard(ans, wrong)
    hints = [
        "An exterior angle of a triangle equals the two inside angles that are far from it, added together.",
        "The two far angles here are %d° and %d°." % (p, qa),
        "A similar one: far angles of 40° and 75° give an exterior angle of 40 + 75 = 115°.",
    ]
    steps = [
        "The exterior angle equals the two far inside angles added together.",
        "Exterior angle = %d + %d = %d." % (p, qa, ext),
        "Check: the inside angle at that corner is 180 − %d = %d, and %d + %d + %d = 180." % (ext, inner, p, qa, inner),
        "So the exterior angle is %s." % ans,
    ]
    beats = [
        B("A triangle with angles of %d and %d degrees, and one side carried on in a straight line. We want the exterior angle." % (p, qa),
          W("q", "Far angles %d° and %d°. Exterior angle = ?" % (p, qa), "given", True)),
        B("The exterior angle sits outside the triangle, next to the third inside angle, on a straight line.",
          W("l1", "Exterior angle = sum of the two far angles", label=True)),
        B("Which sum gives the exterior angle?",
          ask=ASK(["%d + %d" % (p, qa), "180 − %d" % p, "180 − %d − %d" % (p, qa)], 0,
                  "The exterior angle is as big as the two far angles put together.", rot=k)),
        B("%d plus %d is %d." % (p, qa, ext), W("s1", "%d + %d = %d" % (p, qa, ext))),
        B("So the exterior angle is %d degrees." % ext, W("ans", "Exterior angle = %s" % ans, "answer", True), MARK("ans", ans)),
        B("Check another way. The inside angle at that corner is 180 minus %d, which is %d. And %d plus %d plus %d is 180." % (ext, inner, p, qa, inner),
          W("c1", "180 − %d = %d" % (ext, inner)), W("c2", "%d + %d + %d = 180" % (p, qa, inner))),
        B("So the exterior angle is the two far angles together: %d degrees." % ext),
    ]
    note = "Yes! The exterior angle is %d + %d = %d°." % (p, qa, ext)
    return tpl, item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=("e3", p, qa))


# ── E4. Equilateral: a side from the perimeter ───────────────────────────────

def e_equilateral(rng, k):
    tpl = "ab"[k % 2]
    if tpl == "a":
        s = rng.choice(range(36, 100, 4))
        P = 3 * s
        need(P // 3 == s and s + s + s == P, "equilateral two ways")
        q = ("A flower bed in a park is an equilateral triangle. The fence all round it is %d m long. "
             "How long is each side of the flower bed?" % P)
        ans = cm(s, "m")
        wrong = [
            (cm(P // 4, "m"), "This shares the fence by 4, as for a square. A triangle has 3 sides.", "%d ÷ 4" % P),
            (cm(P * 3, "m"), "This multiplies the fence by 3. The fence is already all 3 sides together.", "%d × 3" % P),
            (cm(P // 2, "m"), "This halves the fence. It is shared over 3 equal sides.", "%d ÷ 2" % P),
            (cm(P - 3, "m"), "This takes away 3. The fence is shared equally over the 3 sides.", "%d − 3" % P),
        ]
        hints = [
            "All three sides of an equilateral triangle are equal.",
            "The fence is the perimeter: 3 equal sides together make %d m." % P,
            "A similar one: an equilateral triangle with a perimeter of 75 m has sides of 75 ÷ 3 = 25 m.",
        ]
        steps = [
            "Perimeter = 3 equal sides = %d m." % P,
            "Each side = %d ÷ 3 = %d m." % (P, s),
            "Check: %d + %d + %d = %d." % (s, s, s, P),
            "So each side is %s." % ans,
        ]
        beats = [
            B("An equilateral flower bed with a fence of %d metres all round. How long is each side?" % P,
              W("q", "Equilateral triangle, perimeter %d m. Side = ?" % P, "given", True)),
            B("All three sides are equal.", tri(shape="equilateral")),
            B("The fence goes along all three equal sides. Which sum gives one side?",
              ask=ASK(["%d ÷ 3" % P, "%d ÷ 4" % P, "%d × 3" % P], 0, "Three equal sides share the %d metres." % P, rot=k)),
            B("%d divided by 3 is %d." % (P, s), W("s1", "%d ÷ 3 = %d" % (P, s))),
            B("So each side is %d metres." % s, W("ans", "Side = %s" % ans, "answer", True), MARK("ans", ans)),
            B("Check: %d plus %d plus %d is %d." % (s, s, s, P), W("c1", "%d + %d + %d = %d" % (s, s, s, P))),
            B("So for an equilateral triangle, share the perimeter by 3. Each side is %d metres." % s),
        ]
        note = "Yes! %d ÷ 3 = %d, so each side is %s." % (P, s, ans)
        key = ("e4a", s)
    else:
        sq_side = rng.choice(range(24, 100, 12))
        P = 4 * sq_side
        s = P // 3
        need(3 * s == P and s * 3 == sq_side * 4, "square to triangle two ways")
        name, he, his, him = person(rng)
        q = ("%s bends a wire into a square of side %d cm. Then %s bends the same wire into an equilateral triangle. "
             "How long is each side of the triangle?" % (name, sq_side, he))
        ans = cm(s)
        wrong = [
            (cm(P), "This is the length of the whole wire. It is shared over the triangle's 3 sides.", "4 × %d" % sq_side),
            (cm(sq_side), "This keeps the square's side. The wire is the same, so the perimeters match, not the sides.", "%d" % sq_side),
            (cm(3 * sq_side // 4), "This multiplies by 3 and shares by 4, back to front. The wire is 4 sides long, shared into 3.", "3 × %d ÷ 4" % sq_side),
        ]
        hints = [
            "The same wire makes both shapes, so their perimeters are equal.",
            "Find the wire's length from the square first: 4 sides of %d cm." % sq_side,
            "A similar one: a square of side 15 cm uses 60 cm of wire, which makes a triangle with sides of 60 ÷ 3 = 20 cm.",
        ]
        steps = [
            "Wire = perimeter of the square = 4 × %d = %d cm." % (sq_side, P),
            "The triangle's 3 equal sides share it: %d ÷ 3 = %d cm." % (P, s),
            "Check: 3 × %d = %d." % (s, P),
            "So each side is %s." % ans,
        ]
        beats = [
            B("A wire makes a square of side %d centimetres, then an equilateral triangle. How long is each side of the triangle?" % sq_side,
              W("q", "Square side %d cm, same wire as a triangle" % sq_side, "given", True), W("q2", "Triangle side = ?", label=True)),
            B("What stays the same when the wire is bent again?",
              ask=ASK(["the length of wire", "the length of a side", "the number of sides"], 0,
                      "It is the same wire, so the perimeter stays the same.", rot=k)),
            B("The wire is the square's perimeter: 4 times %d is %d centimetres." % (sq_side, P), W("s1", "4 × %d = %d" % (sq_side, P))),
            B("The triangle shares it over 3 equal sides: %d divided by 3 is %d." % (P, s), W("s2", "%d ÷ 3 = %d" % (P, s))),
            B("So each side of the triangle is %d centimetres." % s, W("ans", "Triangle side = %s" % ans, "answer", True), MARK("ans", ans)),
            B("Check: 3 times %d is %d, the same wire." % (s, P), W("c1", "3 × %d = %d" % (s, P))),
            B("So when a wire changes shape, the perimeter stays the same. Each side here is %d centimetres." % s),
        ]
        note = "Yes! The wire is 4 × %d = %d cm, and %d ÷ 3 = %d cm." % (sq_side, P, P, s)
        key = ("e4b", sq_side)
    guard(ans, wrong)
    return tpl, item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=key)


# ── E5. A right-angled triangle's area ───────────────────────────────────────

def e_right_area(rng, k):
    tpl = "ab"[k % 2]
    b = rng.choice(range(12, 61))
    h = rng.choice(range(10, 49))
    retry_unless(b != h and (b * h) % 2 == 0 and b * h > 200)
    A = b * h // 2
    need(2 * A == b * h and F(b, 2) * h == A, "triangle area two ways")
    name, he, his, him = person(rng)
    if tpl == "a":
        q = ("A flag for %s's school sports day is a right-angled triangle. The two sides that meet at the right angle "
             "are %d cm and %d cm long. What is the area of the flag?" % (name, b, h))
        what = "flag"
    else:
        q = ("A corner of a rectangular garden is cut off to make a right-angled triangular herb patch. The two sides "
             "along the garden's edges are %d m and %d m. What is the area of the herb patch?" % (b, h))
        what = "herb patch"
    u = "cm" if tpl == "a" else "m"
    ans = sq(A, u)
    wrong = [
        (sq(b * h, u), "This is the area of the whole rectangle. The triangle is half of it.", "%d × %d" % (b, h)),
        (sq(b + h, u), "This adds the two sides. Area is half of one side times the other.", "%d + %d" % (b, h)),
        (sq(2 * (b + h), u), "This is the distance round a %d by %d rectangle, not an area." % (b, h), "2 × (%d + %d)" % (b, h)),
    ]
    guard(ans, wrong)
    hints = [
        "A right-angled triangle is half of a rectangle with the same two short sides.",
        "The rectangle would be %d × %d. Take half of it." % (b, h),
        "A similar one: a right-angled triangle with short sides 8 cm and 6 cm has an area of ½ × 8 × 6 = 24 sq cm.",
    ]
    steps = [
        "The triangle is half of a %d by %d rectangle." % (b, h),
        "Rectangle = %d × %d = %d." % (b, h, b * h),
        "Triangle = ½ × %d = %d ÷ 2 = %d." % (b * h, b * h, A),
        "So the area is %s." % ans,
    ]
    beats = [
        B("A right-angled triangle with short sides of %d and %d %s. We want its area." % (b, h, UNIT[u]),
          W("q", "Right-angled triangle, sides %d %s and %d %s. Area = ?" % (b, u, h, u), "given", True)),
        B("Here is the %s. The two short sides meet at the square corner." % what,
          tri(sides={"bc": cm(b, u), "ab": cm(h, u)}, shape="right")),
        B("Box it in with a rectangle. How much of the rectangle does the triangle cover?",
          ask=ASK(["half of it", "all of it", "a quarter of it"], 0,
                  "The slanted side cuts the rectangle into two equal triangles.", rot=k)),
        B("The rectangle is %d times %d, which is %d." % (b, h, b * h), W("s1", "%d × %d = %d" % (b, h, b * h))),
        B("Half of %d is %d." % (b * h, A), W("s2", "%d ÷ 2 = %d" % (b * h, A))),
        B("So the area of the %s is %d square %s." % (what, A, UNIT[u]), W("ans", "Area = %s" % ans, "answer", True), MARK("ans", ans)),
        B("Check: half of %d times %d is %d." % (b, h, A), W("c1", "½ × %d × %d = %d" % (b, h, A))),
        B("So a right-angled triangle is half its rectangle. Here that is %d square %s." % (A, UNIT[u])),
    ]
    note = "Yes! ½ × %d × %d = %d, so the area is %s." % (b, h, A, ans)
    return tpl, item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=("e5", b, h, tpl))


# ══ MEDIUM ═══════════════════════════════════════════════════════════════════

RATIOS = [(a, b, c) for a in range(1, 10) for b in range(a + 1, 11) for c in range(b + 1, 13)
          if 180 % (a + b + c) == 0 and a + b + c >= 6]


# ── M1. Angles in a ratio ────────────────────────────────────────────────────

def m_ratio(rng, k):
    tpl = "ab"[k % 2]
    p, qq, r = rng.choice(RATIOS)
    # A smallest angle under 20° crowds its label off the Living Maths stage (1 : 6 : 11 gives 10°):
    # take the next ratio in the list whose smallest angle is 20° or more. No extra draw, so the
    # questions after this type are unchanged.
    i = RATIOS.index((p, qq, r))
    while (180 // sum(RATIOS[i])) * RATIOS[i][0] < 20:
        i = (i + 1) % len(RATIOS)
    p, qq, r = RATIOS[i]
    nparts = lambda n: "1 part" if n == 1 else "%d parts" % n
    s = p + qq + r
    one = 180 // s
    angs = [p * one, qq * one, r * one]
    need(sum(angs) == 180 and F(180 * r, s) == angs[2], "ratio two ways")
    retry_unless(angs[0] >= 10)
    thing = rng.choice(["a triangular kite", "a triangular garden plot", "a triangular sail", "a triangular rangoli tile"])
    if tpl == "a":
        q = "The angles of %s are in the ratio %d : %d : %d. What is its largest angle?" % (thing, p, qq, r)
        ans_v, word = angs[2], "largest"
        wrong = [
            (deg(360 // s * r), "This shares 360° into the parts. The angles of a triangle add up to 180°.", "360 ÷ %d × %d" % (s, r)),
            (deg(one), "This is one part. The largest angle is %d parts." % r, "180 ÷ %d" % s),
            (deg(angs[1]), "This is the middle angle, %d parts. The largest angle is %d parts." % (qq, r), "180 ÷ %d × %d" % (s, qq)),
            (deg(angs[0]), "This is the smallest angle, %s." % nparts(p), "180 ÷ %d × %d" % (s, p)),
        ]
    else:
        q = "The angles of %s are in the ratio %d : %d : %d. What is its smallest angle?" % (thing, p, qq, r)
        ans_v, word = angs[0], "smallest"
        wrong = [
            (deg(angs[2]), "This is the largest angle, %d parts. The smallest angle is %s." % (r, nparts(p)), "180 ÷ %d × %d" % (s, r)),
            (deg(angs[1]), "This is the middle angle, %d parts." % qq, "180 ÷ %d × %d" % (s, qq)),
            (deg(360 // s * p), "This shares 360° into the parts. The angles of a triangle add up to 180°.", "360 ÷ %d × %d" % (s, p)),
            (deg(180 // 3), "This shares 180° into 3 equal angles. The angles are not equal: there are %d parts in all." % s, "180 ÷ 3"),
        ]
    retry_unless((360 % s) == 0)
    ans = deg(ans_v)
    guard(ans, wrong)
    hints = [
        "A ratio of %d : %d : %d means the 180° is shared into %d + %d + %d equal parts." % (p, qq, r, p, qq, r),
        "Find one part first: 180 ÷ (number of parts). Then the %s angle is %s." % (word, nparts(r if tpl == "a" else p)),
        "A similar one: angles in the ratio 1 : 2 : 3 make 6 parts, so one part is 30° and the angles are 30°, 60° and 90°.",
    ]
    steps = [
        "Parts in all = %d + %d + %d = %d." % (p, qq, r, s),
        "One part = 180 ÷ %d = %d." % (s, one),
        "The angles are %d × %d = %d, %d × %d = %d and %d × %d = %d." % (p, one, angs[0], qq, one, angs[1], r, one, angs[2]),
        "So the %s angle is %s." % (word, ans),
    ]
    beats = [
        B("The angles of a triangle are in the ratio %d to %d to %d. We want the %s angle." % (p, qq, r, word),
          W("q", "Angles in the ratio %d : %d : %d. %s angle = ?" % (p, qq, r, word.capitalize()), "given", True)),
        B("The three angles share 180 degrees in parts. How many parts are there in all?",
          W("r", RULE, label=True),
          ask=ASK(["%d + %d + %d" % (p, qq, r), "%d × %d × %d" % (p, qq, r), "3"], 0,
                  "Each angle is so many parts, so add the parts.", rot=k)),
        B("%d plus %d plus %d is %d parts." % (p, qq, r, s), W("s1", "%d + %d + %d = %d" % (p, qq, r, s))),
        B("%d parts make 180 degrees, so one part is 180 divided by %d, which is %d." % (s, s, one),
          W("s2", "180 ÷ %d = %d" % (s, one)), NOTE("s2", "= %d" % one, "one part")),
        B("Now each angle: %s, %d parts and %d parts." % (nparts(p), qq, r),
          W("s3", "%d × %d = %d" % (p, one, angs[0])), W("s4", "%d × %d = %d" % (qq, one, angs[1])), W("s5", "%d × %d = %d" % (r, one, angs[2]))),
        B("So the %s angle is %d degrees." % (word, ans_v), W("ans", "%s angle = %s" % (word.capitalize(), ans), "answer", True), MARK("ans", ans)),
        B("Check: %d plus %d plus %d is 180." % tuple(angs), W("c1", "%d + %d + %d = 180" % tuple(angs))),
        B("So for angles in a ratio: add the parts, find one part, then count the parts you need. The %s angle is %d degrees." % (word, ans_v)),
    ]
    note = "Yes! One part is 180 ÷ %d = %d°, and the %s angle is %s." % (s, one, word, ans)
    return tpl, item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=("m1", p, qq, r, tpl))


# ── M2. Third angle when one angle is given through another ──────────────────

def m_third_rel(rng, k):
    tpl = "ab"[k % 2]
    a = rng.choice(range(18, 61))
    if tpl == "a":
        m = rng.choice([2, 3])
        b = m * a
        rel_q = "%s times the first" % {2: "twice", 3: "three times"}[m] if False else ("twice the first" if m == 2 else "three times the first")
        rel_calc = "%d × %d" % (m, a)
        rel_say = "%s times %d is %d" % (m, a, b)
    else:
        d = rng.choice(range(12, 41))
        b = a + d
        m = d
        rel_q = "%d° more than the first" % d
        rel_calc = "%d + %d" % (a, d)
        rel_say = "%d plus %d is %d" % (a, d, b)
    c = 180 - a - b
    retry_unless(c >= 12 and len({a, b, c}) == 3)
    need(a + b + c == 180 and (180 - b) - a == c, "third angle two ways")
    thing = rng.choice(["a triangular signboard", "a triangle drawn on the board", "a triangular piece of cardboard", "a triangular field"])
    q = "One angle of %s is %d°. A second angle is %s. What is the third angle?" % (thing, a, rel_q)
    ans = deg(c)
    if tpl == "a":
        wrong = [
            (deg(180 - 2 * a), "This makes the second angle the same as the first. It is %d times the first." % m, "180 − %d − %d" % (a, a)),
            (deg(180 - b), "This takes away only the second angle. The first angle takes up room in the 180° too.", "180 − %d × %d" % (m, a)),
            (deg(a + b), "This is the first two angles added together. The third angle is what is left of 180°.", "%d + %d × %d" % (a, m, a)),
            (deg(180 - a - m), "This takes away %d, as if the second angle were %d°. It is %d times %d°." % (m, m, m, a), "180 − %d − %d" % (a, m)),
        ]
    else:
        wrong = [
            (deg(180 - a - d), "This uses %d° as the second angle. The second angle is %d° more than %d°." % (d, d, a), "180 − %d − %d" % (a, d)),
            (deg(180 - 2 * a), "This makes the second angle equal to the first. It is %d° more." % d, "180 − %d − %d" % (a, a)),
            (deg(a + b), "This is the first two angles added together. The third angle is what is left of 180°.", "%d + %d + %d" % (a, a, d)),
        ]
    guard(ans, wrong)
    hints = [
        "Work out the second angle first, then use the 180° rule.",
        "The second angle is %s. Then take both angles from 180°." % rel_q,
        "A similar one: one angle 40°, a second 25° more, so 65°. The third is 180 − 40 − 65 = 75°.",
    ]
    steps = [
        "Second angle = %s = %d." % (rel_calc, b),
        "The two angles together = %d + %d = %d." % (a, b, a + b),
        "Third angle = 180 − %d = %d." % (a + b, c),
        "So the third angle is %s." % ans,
    ]
    beats = [
        B("One angle of a triangle is %d degrees. The second is %s. We want the third angle." % (a, rel_q.replace("°", " degrees")),
          W("q", "Angles: %d°, second %s, third ?" % (a, rel_q), "given", True)),
        B("First the second angle: %s." % rel_say, W("w1", "%s = %d" % (rel_calc, b)), NOTE("w1", "= %d" % b, "second angle")),
        B("Now the rule for every triangle. Which sum gives the third angle?",
          W("r", RULE, label=True),
          ask=ASK(["180 − %d − %d" % (a, b), "180 − %d" % b, "%d + %d" % (a, b)], 0,
                  "Both angles we know take up room in the 180 degrees.", rot=k)),
        B("%d plus %d is %d, and 180 minus %d is %d." % (a, b, a + b, a + b, c),
          W("s1", "%d + %d = %d" % (a, b, a + b)), W("s2", "180 − %d = %d" % (a + b, c))),
        B("So the third angle is %d degrees." % c, W("ans", "Third angle = %s" % ans, "answer", True), MARK("ans", ans)),
        B("Check: %d plus %d plus %d is 180." % (a, b, c), W("c1", "%d + %d + %d = 180" % (a, b, c))),
        B("The trap is to use the number in the words as the second angle. Work the second angle out first."),
        B("So: every angle the story describes, then what is left of 180. Here the third angle is %d degrees." % c),
    ]
    note = "Yes! The second angle is %d°, so the third is 180 − %d − %d = %d°." % (b, a, b, c)
    return tpl, item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=("m2", a, m, tpl))


# ── M3. Isosceles: the odd angle from the two equal ones ─────────────────────

def m_iso_vertex(rng, k):
    tpl = "ab"[k % 2]
    x = rng.choice(range(36, 87, 2))
    retry_unless(x != 60)
    top = 180 - 2 * x
    need(top + x + x == 180 and 180 - x - x == top, "iso vertex two ways")
    if tpl == "a":
        q = "In an isosceles triangle, the two equal angles are each %d°. What is the third angle?" % x
    else:
        name, he, his, him = person(rng)
        q = ("%s cuts a triangle from card with two equal sides. The two angles at the ends of the third side are "
             "each %d°. What is the angle between the two equal sides?" % (name, x))
    ans = deg(top)
    wrong = [
        (deg(180 - x), "This takes away only one of the equal angles. There are two of them.", "180 − %d" % x),
        (deg(2 * x), "This is the two equal angles together. The third angle is what is left of 180°.", "2 × %d" % x),
        (deg((180 - x) // 2), "This halves what is left, as if %d° were the odd angle. Here the two %d° angles are the equal ones." % (x, x), "(180 − %d) ÷ 2" % x),
    ]
    guard(ans, wrong)
    hints = [
        "Two angles are %d° each, so together they take up 2 × %d°." % (x, x),
        "The third angle is what is left of 180° after both equal angles.",
        "A similar one: two equal angles of 50° each leave 180 − 50 − 50 = 80° for the third angle.",
    ]
    steps = [
        "The two equal angles together = %d + %d = %d." % (x, x, 2 * x),
        "Third angle = 180 − %d = %d." % (2 * x, top),
        "Check: %d + %d + %d = 180." % (x, x, top),
        "So the third angle is %s." % ans,
    ]
    beats = [
        B("An isosceles triangle with two equal angles of %d degrees each. We want the third angle." % x,
          W("q", "Isosceles: two equal angles %d° each. Third = ?" % x, "given", True)),
        B("Here it is, with its two equal angles at the bottom.", tri(angles={"a": "?", "b": deg(x), "c": deg(x)}, shape="isosceles")),
        B("The three angles add up to 180 degrees. Which sum gives the third angle?",
          W("r", RULE, label=True),
          ask=ASK(["180 − %d − %d" % (x, x), "180 − %d" % x, "%d + %d" % (x, x)], 0,
                  "Both equal angles take up room in the 180 degrees.", rot=k)),
        B("The two equal angles: %d plus %d is %d." % (x, x, 2 * x), W("s1", "%d + %d = %d" % (x, x, 2 * x))),
        B("What is left: 180 minus %d is %d." % (2 * x, top), W("s2", "180 − %d = %d" % (2 * x, top))),
        B("So the third angle is %d degrees." % top, W("ans", "Third angle = %s" % ans, "answer", True), MARK("ans", ans)),
        B("Check: %d plus %d plus %d is 180." % (x, x, top), W("c1", "%d + %d + %d = 180" % (x, x, top))),
        B("So with two equal angles given, take both from 180. The third angle is %d degrees." % top),
    ]
    note = "Yes! 180 − %d − %d = %d, so the third angle is %s." % (x, x, top, ans)
    return tpl, item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=("m3", x))


# ── M4. Exterior angle: a far angle, or the largest angle ────────────────────

def m_exterior(rng, k):
    tpl = "ab"[k % 2]
    ext = rng.choice(range(100, 151))
    a = rng.choice(range(25, 71))
    b = ext - a
    c = 180 - ext
    retry_unless(b >= 15 and len({a, b, c}) == 3)
    need(a + b + c == 180 and ext - a == b, "exterior far angle two ways")
    if tpl == "a":
        q = ("In triangle ABC, the side BC is made longer beyond C. The exterior angle at C is %d°, and angle A is %d°. "
             "What is angle B?" % (ext, a))
        ans_v = b
        ans = deg(b)
        wrong = [
            (deg(c), "This is angle ACB, the inside angle at C. Angle B is one of the two far angles.", "180 − %d" % ext),
            (deg(180 - a - c) if False else deg(ext + a), "This adds angle A to the exterior angle. The exterior angle is A and B together, so take A away.", "%d + %d" % (ext, a)),
            (deg(180 - a), "This takes angle A from 180°. The exterior angle, not 180°, is A and B together.", "180 − %d" % a),
        ]
        steps = [
            "The exterior angle at C equals angle A + angle B.",
            "Angle B = %d − %d = %d." % (ext, a, b),
            "Check: angle C = 180 − %d = %d, and %d + %d + %d = 180." % (ext, c, a, b, c),
            "So angle B is %s." % ans,
        ]
        last_say = "So angle B is %d degrees." % b
        what = "Angle B"
    else:
        big = max(a, b, c)
        q = ("One side of a triangle is made longer, making an exterior angle of %d°. One of the two inside angles far "
             "from it is %d°. What is the largest inside angle of the triangle?" % (ext, a))
        retry_unless(big != a)
        ans_v = big
        ans = deg(big)
        wrong = [
            (deg(ext), "This is the exterior angle. It is outside the triangle.", "%d" % ext),
            (deg(b if big == c else c), ("This is the other far angle, %d − %d. The inside angle next to the exterior angle is bigger." % (ext, a)) if big == c
             else ("This is the inside angle next to the exterior angle, 180 − %d. The other far angle is bigger." % ext),
             ("%d − %d" % (ext, a)) if big == c else ("180 − %d" % ext)),
            (deg(180 - a), "This takes %d° from 180°. The far angles add up to the exterior angle, not to 180°." % a, "180 − %d" % a),
        ]
        steps = [
            "The other far angle = %d − %d = %d." % (ext, a, b),
            "The inside angle next to the exterior angle = 180 − %d = %d." % (ext, c),
            "The three angles are %d, %d and %d (they add up to 180)." % (a, b, c),
            "So the largest inside angle is %s." % ans,
        ]
        last_say = "So the largest inside angle is %d degrees." % big
        what = "Largest angle"
    guard(ans, wrong)
    hints = [
        "An exterior angle equals the two inside angles far from it added together.",
        "The inside angle next to the exterior angle makes 180° with it." if tpl == "b" else "So angle A and angle B together make %d°." % ext,
        "A similar one: an exterior angle of 120° with one far angle of 50° leaves 70° for the other far angle.",
    ]
    beats = [
        B("A triangle with an exterior angle of %d degrees, and a far inside angle of %d degrees." % (ext, a),
          W("q", "Exterior angle %d°, one far angle %d°" % (ext, a), "given", True), W("q2", "%s = ?" % what, label=True)),
        B("The exterior angle equals the two far inside angles added together.",
          W("l1", "Exterior angle = sum of the two far angles", label=True)),
        B("So how do we find the other far angle?",
          ask=ASK(["%d − %d" % (ext, a), "%d + %d" % (ext, a), "180 − %d" % a], 0,
                  "The two far angles make %d together, so take away the one we know." % ext, rot=k)),
        B("%d minus %d is %d." % (ext, a, b), W("s1", "%d − %d = %d" % (ext, a, b))),
        B("The inside angle next to the exterior angle sits on a straight line with it: 180 minus %d is %d." % (ext, c),
          W("s2", "180 − %d = %d" % (ext, c))),
        B(last_say, W("ans", "%s = %s" % (what, ans), "answer", True), MARK("ans", ans)),
        B("Check: %d plus %d plus %d is 180." % (a, b, c), W("c1", "%d + %d + %d = 180" % (a, b, c))),
        B("So: the exterior angle is the two far angles together, and it makes a straight line with the angle beside it."),
    ]
    note = "Yes! The angles are %d°, %d° and %d°, so it is %s." % (a, b, c, ans)
    return tpl, item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=("m4", ext, a, tpl))


# ── M5. How long can the third side be? ──────────────────────────────────────

def m_inequality(rng, k):
    tpl = "ab"[k % 2]
    a = rng.choice(range(4, 16))
    b = rng.choice(range(6, 25))
    retry_unless(b > a + 1)
    lo, hi = b - a, a + b
    count = hi - lo - 1
    need(count == 2 * a - 1 and len(range(lo + 1, hi)) == count, "third-side count two ways")
    name, he, his, him = person(rng)
    if tpl == "a":
        q = ("%s has two sticks, %d cm and %d cm long, for two sides of a triangle. The third stick must be a whole number "
             "of centimetres. How many different lengths could the third stick be?" % (name, a, b))
        ans = "%d" % count
        wrong = [
            ("%d" % (hi - lo + 1), "This counts %d cm and %d cm too. At exactly those lengths the sticks lie flat and make no triangle." % (lo, hi),
             "(%d + %d) − (%d − %d) + 1" % (a, b, b, a)),
            ("%d" % (hi - lo), "This counts one of the two end lengths, %d cm or %d cm. Neither makes a triangle." % (lo, hi),
             "(%d + %d) − (%d − %d)" % (a, b, b, a)),
            ("%d" % (hi - 1), "This counts every length shorter than %d cm. A stick of %d cm or less is too short to close the triangle." % (hi, lo),
             "%d + %d − 1" % (a, b)),
        ]
        steps = [
            "The third side must be longer than %d − %d = %d cm." % (b, a, lo),
            "It must be shorter than %d + %d = %d cm." % (a, b, hi),
            "Whole numbers from %d to %d: %d − %d + 1 = %d lengths." % (lo + 1, hi - 1, hi - 1, lo + 1, count),
            "So the third stick could be %d different lengths." % count,
        ]
        final = "Number of lengths = %d" % count
        last_say = "So there are %d different lengths." % count
    else:
        q = ("Two sides of a triangular frame are %d cm and %d cm. The third side is a whole number of centimetres. "
             "What is the greatest length the third side can have?" % (a, b))
        ans = cm(hi - 1)
        wrong = [
            (cm(hi), "This is exactly %d + %d. The two sides would lie flat along it and make no triangle." % (a, b), "%d + %d" % (a, b)),
            (cm(lo + 1), "This is the shortest the third side can be. The question asks for the greatest.", "%d − %d + 1" % (b, a)),
            (cm(hi + 1), "This is longer than %d + %d. The two sides could not reach across it." % (a, b), "%d + %d + 1" % (a, b)),
        ]
        steps = [
            "The third side must be shorter than %d + %d = %d cm." % (a, b, hi),
            "It must also be longer than %d − %d = %d cm." % (b, a, lo),
            "The greatest whole number below %d is %d − 1 = %d." % (hi, hi, hi - 1),
            "So the greatest length is %s." % ans,
        ]
        final = "Greatest third side = %s" % ans
        last_say = "So the greatest length is %d centimetres." % (hi - 1)
    guard(ans, wrong)
    hints = [
        "Any two sides of a triangle together must be longer than the third side.",
        "The third side must be longer than %d − %d and shorter than %d + %d." % (b, a, a, b),
        "A similar one: sides of 3 cm and 8 cm. The third side is between 5 cm and 11 cm, so it can be 6, 7, 8, 9 or 10 cm.",
    ]
    beats = [
        B("Two sides of a triangle are %d and %d centimetres. The third side is a whole number of centimetres." % (a, b),
          W("q", "Sides %d cm and %d cm, third side whole cm" % (a, b), "given", True),
          W("q2", "How many lengths?" if tpl == "a" else "Greatest third side = ?", label=True)),
        B("Picture the %d centimetre side flat, with the %d swinging on one end. The rule: two sides together must be longer than the third." % (b, a),
          W("l1", "Any two sides together > the third side", label=True)),
        B("How long can the third side be at most?",
          ask=ASK(["less than %d + %d" % (a, b), "less than %d" % b, "less than %d − %d" % (b, a)], 0,
                  "If it were as long as the two sides together, they would lie flat along it.", rot=k)),
        B("%d plus %d is %d, so the third side is shorter than %d." % (a, b, hi, hi), W("s1", "%d + %d = %d" % (a, b, hi))),
        B("And it must be longer than %d minus %d, which is %d, or the two sides would overhang it." % (b, a, lo), W("s2", "%d − %d = %d" % (b, a, lo))),
    ]
    if tpl == "a":
        beats.append(B("So the lengths run from %d to %d. That is %d minus %d, plus 1, which is %d lengths." % (lo + 1, hi - 1, hi - 1, lo + 1, count),
                       W("s3", "%d − %d + 1 = %d" % (hi - 1, lo + 1, count))))
    else:
        beats.append(B("The greatest whole number below %d is %d." % (hi, hi - 1), W("s3", "%d − 1 = %d" % (hi, hi - 1))))
    beats += [
        B(last_say, W("ans", final, "answer", True), MARK("ans", final.split("= ")[1])),
        B("The ends, %d and %d, do not count: at those lengths the sides lie flat and the triangle does not close." % (lo, hi)),
    ]
    note = ("Yes! The third side is between %d cm and %d cm, so it can be %d to %d cm: %d lengths." % (lo, hi, lo + 1, hi - 1, count)) if tpl == "a" else \
        ("Yes! It must be shorter than %d + %d = %d cm, so the greatest whole length is %s." % (a, b, hi, ans))
    return tpl, item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=("m5", a, b, tpl))


# ── M6. Isosceles perimeter: the third side, or each equal side ──────────────

def m_iso_perimeter(rng, k):
    tpl = "ab"[k % 2]
    e = rng.choice(range(15, 91))
    base = rng.choice(range(10, 2 * e))
    retry_unless(base != e and base < 2 * e and base > 5)
    u = rng.choice(["cm", "m"])
    P = 2 * e + base
    need(P - e - e == base and (P - base) % 2 == 0 and (P - base) // 2 == e, "iso perimeter two ways")
    thing = "a garden" if u == "m" else "a badge"
    if tpl == "a":
        q = ("The two equal sides of an isosceles triangular %s are %d %s each. Its perimeter is %d %s. "
             "How long is the third side?" % (thing.split(" ")[1], e, u, P, u))
        ans = cm(base, u)
        wrong = [
            (cm(P - e, u), "This takes away only one of the equal sides. There are two of them.", "%d − %d" % (P, e)),
            (cm(2 * e, u), "This is the two equal sides together. The third side is what is left of the perimeter.", "2 × %d" % e),
        ]
        if P % 3 == 0:
            wrong.append((cm(P // 3, u), "This shares the perimeter into 3 equal sides. Only two of the sides are equal.", "%d ÷ 3" % P))
        wrong.append((cm(P + e, u), "This adds an equal side instead of taking both away.", "%d + %d" % (P, e)))
        steps = [
            "The two equal sides together = %d + %d = %d %s." % (e, e, 2 * e, u),
            "Third side = %d − %d = %d %s." % (P, 2 * e, base, u),
            "Check: %d + %d + %d = %d." % (e, e, base, P),
            "So the third side is %s." % ans,
        ]
        beats = [
            B("An isosceles triangle with equal sides of %d %s and a perimeter of %d %s. We want the third side." % (e, UNIT[u], P, UNIT[u]),
              W("q", "Isosceles, equal sides %d %s, perimeter %d %s" % (e, u, P, u), "given", True), W("q2", "Third side = ?", label=True)),
            B("Here it is, with the two equal sides marked.", tri(sides={"ab": cm(e, u), "ca": cm(e, u), "bc": "?"}, shape="isosceles")),
            B("The perimeter is all three sides together. Which sum gives the third side?",
              ask=ASK(["%d − %d − %d" % (P, e, e), "%d − %d" % (P, e), "%d ÷ 3" % P], 0,
                      "Both equal sides are part of the perimeter, so take both away.", rot=k)),
            B("The equal sides: %d plus %d is %d." % (e, e, 2 * e), W("s1", "%d + %d = %d" % (e, e, 2 * e))),
            B("What is left: %d minus %d is %d." % (P, 2 * e, base), W("s2", "%d − %d = %d" % (P, 2 * e, base))),
            B("So the third side is %d %s." % (base, UNIT[u]), W("ans", "Third side = %s" % ans, "answer", True), MARK("ans", ans)),
            B("Check: %d plus %d plus %d is %d." % (e, e, base, P), W("c1", "%d + %d + %d = %d" % (e, e, base, P))),
            B("So take both equal sides from the perimeter. The third side is %d %s." % (base, UNIT[u])),
        ]
        note = "Yes! %d − %d − %d = %d, so the third side is %s." % (P, e, e, base, ans)
    else:
        q = ("An isosceles triangular %s has a perimeter of %d %s. Its unequal side is %d %s. "
             "How long is each of the two equal sides?" % (thing.split(" ")[1], P, u, base, u))
        ans = cm(e, u)
        wrong = [
            (cm(P - base, u), "This is both equal sides together. Halve it to get each one.", "%d − %d" % (P, base)),
            (cm(F(P + base, 2), u), "This adds the unequal side instead of taking it away.", "(%d + %d) ÷ 2" % (P, base)),
        ]
        if P % 3 == 0:
            wrong.append((cm(P // 3, u), "This shares the perimeter into 3 equal sides. The unequal side is different.", "%d ÷ 3" % P))
        if (P - base) % 3 == 0:
            wrong.append((cm((P - base) // 3, u), "This shares what is left between 3 sides. Only the 2 equal sides are left.", "(%d − %d) ÷ 3" % (P, base)))
        steps = [
            "The two equal sides together = %d − %d = %d %s." % (P, base, P - base, u),
            "Each equal side = %d ÷ 2 = %d %s." % (P - base, e, u),
            "Check: %d + %d + %d = %d." % (e, e, base, P),
            "So each equal side is %s." % ans,
        ]
        beats = [
            B("An isosceles triangle with a perimeter of %d %s and an unequal side of %d %s. We want each equal side." % (P, UNIT[u], base, UNIT[u]),
              W("q", "Isosceles, perimeter %d %s, unequal side %d %s" % (P, u, base, u), "given", True), W("q2", "Each equal side = ?", label=True)),
            B("Take the unequal side off the perimeter first. What is left?",
              ask=ASK(["%d − %d" % (P, base), "%d + %d" % (P, base), "%d ÷ 3" % P], 0,
                      "The perimeter is the unequal side and the two equal sides.", rot=k)),
            B("%d minus %d is %d. That is the two equal sides together." % (P, base, P - base), W("s1", "%d − %d = %d" % (P, base, P - base))),
            B("They are equal, so halve it: %d divided by 2 is %d." % (P - base, e), W("s2", "%d ÷ 2 = %d" % (P - base, e))),
            B("So each equal side is %d %s." % (e, UNIT[u]), W("ans", "Each equal side = %s" % ans, "answer", True), MARK("ans", ans)),
            B("Check: %d plus %d plus %d is %d." % (e, e, base, P), W("c1", "%d + %d + %d = %d" % (e, e, base, P))),
            B("So take the odd side away first, then halve. Each equal side is %d %s." % (e, UNIT[u])),
        ]
        note = "Yes! (%d − %d) ÷ 2 = %d, so each equal side is %s." % (P, base, e, ans)
    guard(ans, wrong)
    hints = [
        "An isosceles triangle has two equal sides. The perimeter is all three sides together.",
        "Take away what you know from %d %s, then see what is left." % (P, u),
        "A similar one: equal sides of 10 cm and a perimeter of 32 cm leave 32 − 10 − 10 = 12 cm for the third side.",
    ]
    return tpl, item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=("m6", e, base, tpl))


# ── M7. Name the triangle from its angles, with the reason ───────────────────

KINDS = ["acute-angled", "right-angled", "obtuse-angled"]


def m_classify(rng, k):
    tpl = "ab"[k % 2]
    if tpl == "a":
        p, qq, r = rng.choice(RATIOS)
        s = p + qq + r
        one = 180 // s
        angs = [p * one, qq * one, r * one]
        q = "The angles of a triangle are in the ratio %d : %d : %d. What kind of triangle is it?" % (p, qq, r)
        steps = [
            "Parts = %d + %d + %d = %d, so one part = 180 ÷ %d = %d." % (p, qq, r, s, s, one),
            "The angles are %d, %d and %d." % tuple(angs),
            "The largest angle is %d, compared with 90." % angs[2],
        ]
    else:
        a = rng.choice(range(20, 100))
        b = rng.choice(range(20, 100))
        c = 180 - a - b
        retry_unless(c >= 10 and len({a, b, c}) == 3)
        angs = sorted([a, b, c])
        q = ("Two angles of a triangular tile are %d° and %d°. What kind of triangle is the tile, by its angles?" % (a, b))
        steps = [
            "Third angle = 180 − %d − %d = %d." % (a, b, c),
            "The angles are %d, %d and %d." % tuple(angs),
            "The largest angle is %d, compared with 90." % angs[2],
        ]
    big = max(angs)
    need(sum(angs) == 180, "angles make 180")
    kind = "acute-angled" if big < 90 else "right-angled" if big == 90 else "obtuse-angled"
    retry_unless(len(set(angs)) == 3)
    ans = kind
    big_note = {"acute-angled": "An acute-angled triangle has all three angles less than 90°. Here the largest angle is %d°." % big,
                "right-angled": "A right-angled triangle has one angle of exactly 90°. Here the largest angle is %d°." % big,
                "obtuse-angled": "An obtuse-angled triangle has one angle more than 90°. Here the largest angle is %d°." % big}
    wrong = [(w, big_note[w], None) for w in KINDS if w != kind]
    wrong.append(("equilateral", "An equilateral triangle has three equal angles of 60°. These three angles are all different.", None))
    steps.append("So the triangle is %s." % kind)
    if big < 90:
        reason = "all three are less than 90"
    elif big == 90:
        reason = "one angle is exactly 90"
    else:
        reason = "one angle is more than 90"
    hints = [
        "Find all three angles first. Then look at the largest one.",
        "Compare the largest angle with 90°: less, equal or more?",
        "A similar one: angles of 30°, 50° and 100°. The largest, 100°, is more than 90°, so the triangle is obtuse-angled.",
    ]
    first = [B("A triangle %s. We want its kind, by its angles." % ("with angles in the ratio %d to %d to %d" % (p, qq, r) if tpl == "a" else "with two angles of %d and %d degrees" % (a, b)),
               W("q", ("Angles in the ratio %d : %d : %d. What kind?" % (p, qq, r)) if tpl == "a" else ("Angles %d° and %d°. What kind?" % (a, b)), "given", True))]
    if tpl == "a":
        work = [
            B("The angles share 180 degrees in parts: %d plus %d plus %d is %d parts, so one part is 180 divided by %d, which is %d." % (p, qq, r, s, s, one),
              W("r", RULE, label=True), W("s1", "%d + %d + %d = %d" % (p, qq, r, s)), W("s2", "180 ÷ %d = %d" % (s, one))),
            B("So the angles are %d, %d and %d." % tuple(angs),
              W("s3", "%d × %d = %d" % (p, one, angs[0])), W("s4", "%d × %d = %d" % (qq, one, angs[1])), W("s5", "%d × %d = %d" % (r, one, angs[2]))),
        ]
    else:
        work = [
            B("First the third angle. The three add up to 180: %d plus %d is %d, and 180 minus %d is %d." % (a, b, a + b, a + b, c),
              W("r", RULE, label=True), W("s1", "%d + %d = %d" % (a, b, a + b)), W("s2", "180 − %d = %d" % (a + b, c))),
        ]
    beats = first + work + [
        B("Now look at the largest angle, %d. Which kind of triangle is it?" % big,
          W("k1", "Acute: all three angles less than 90°", label=True), W("k2", "Right: one angle exactly 90°", label=True),
          W("k3", "Obtuse: one angle more than 90°", label=True),
          ask=ASK(["acute-angled", "right-angled", "obtuse-angled"], KINDS.index(kind),
                  "Compare %d with 90: %s." % (big, "it is less" if big < 90 else "it is equal" if big == 90 else "it is more"), rot=0)),
        B("So the triangle is %s, because %s." % (kind, reason), W("ans", "The triangle is %s" % kind, "answer", True), MARK("ans", kind)),
        B("Check: %d plus %d plus %d is 180." % tuple(angs), W("c1", "%d + %d + %d = 180" % tuple(angs))),
        B("So: find every angle, then judge by the largest. This one is %s." % kind),
    ]
    note = "Yes! The angles are %d°, %d° and %d°, and %s, so it is %s." % (angs[0], angs[1], angs[2], reason, kind)
    key = ("m7", tpl, tuple(angs))
    return tpl, item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=key)


# ══ HARD ═════════════════════════════════════════════════════════════════════

# ── H1. Isosceles sides written with a letter ────────────────────────────────

def h_iso_algebra(rng, k):
    tpl = "ab"[k % 2]
    if tpl == "a":
        p1, c1 = rng.choice([2, 3, 4]), rng.choice(range(2, 12))
        p2 = p1 + rng.choice([1, 2, 3])
        d = p2 - p1
        x = rng.choice(range(3, 11))
        c2 = p2 * x - p1 * x - c1
        retry_unless(c2 > 0)
        # Equal sides p1·x + c1 and p2·x − c2; third side p3·x + c3.
        p3, c3 = rng.choice([1, 2, 3]), rng.choice(range(1, 10))
        eq_side = p1 * x + c1
        third = p3 * x + c3
        need(p2 * x - c2 == eq_side, "equal sides agree")
        retry_unless(third != eq_side and third < 2 * eq_side)
        per = 2 * eq_side + third
        need((c1 + c2) % d == 0 and (c1 + c2) // d == x, "x two ways")
        q = ("In an isosceles triangle, the two equal sides are (%dx + %d) cm and (%dx − %d) cm, and the third side is "
             "(%dx + %d) cm. What is the perimeter of the triangle?" % (p1, c1, p2, c2, p3, c3))
        ans = cm(per)
        # The slip: moving the numbers the wrong way gives d·x = c2 − c1.
        wrong = [
            (cm(x), "This is the value of x, not the perimeter. Put x back into the three sides.", "(%d + %d) ÷ (%d − %d)" % (c1, c2, p2, p1)),
            (cm(eq_side + third), "This counts only one of the equal sides. There are two of them.", "%d × %d + %d + %d × %d + %d" % (p1, x, c1, p3, x, c3)),
            (cm(3 * eq_side), "This uses the equal side three times. The third side is different.", "3 × (%d × %d + %d)" % (p1, x, c1)),
        ]
        if c2 > c1 and (c2 - c1) % d == 0:
            xs = (c2 - c1) // d
            wrong.insert(1, (cm(2 * (p1 * xs + c1) + p3 * xs + c3),
                             "This takes %d from %d when solving for x. Adding %d to both sides gives %d = %dx." % (c1, c2, c2, c1 + c2, d) if d > 1 else
                             "This takes %d from %d when solving for x. Adding %d to both sides gives %d = x." % (c1, c2, c2, c1 + c2),
                             "2 × (%d × %d + %d) + %d × %d + %d" % (p1, xs, c1, p3, xs, c3)))
        steps = [
            "The equal sides match: %dx + %d = %dx − %d." % (p1, c1, p2, c2),
            "Add %d to both sides and take away %dx: %dx = %d, so x = %d ÷ %d = %d." % (c2, p1, d, c1 + c2, c1 + c2, d, x),
            "Sides: %d × %d + %d = %d, %d, and %d × %d + %d = %d." % (p1, x, c1, eq_side, eq_side, p3, x, c3, third),
            "Perimeter = %d + %d + %d = %d cm." % (eq_side, eq_side, third, per),
            "So the perimeter is %s." % ans,
        ]
        hints = [
            "The two equal sides are equal, so set (%dx + %d) equal to (%dx − %d) and find x." % (p1, c1, p2, c2),
            "Add %d to both sides and take %dx from both sides; then put x into all three sides." % (c2, p1),
            "A similar one: equal sides (x + 7) and (2x + 2) give x = 5, so the sides are 12 and 12.",
        ]
        beats = [
            B("An isosceles triangle whose sides are written with x. The two equal sides are %d x plus %d, and %d x minus %d. We want the perimeter." % (p1, c1, p2, c2),
              W("q", "Equal sides (%dx + %d), (%dx − %d); third (%dx + %d)" % (p1, c1, p2, c2, p3, c3), "given", True),
              W("q2", "Perimeter = ?", label=True)),
            B("The two equal sides are the same length, so their expressions are equal.",
              W("e1", "%dx + %d = %dx − %d" % (p1, c1, p2, c2), label=True)),
            B("To gather the x's on one side, what do we do to both sides?",
              ask=ASK(["add %d, take away %dx" % (c2, p1), "take away %d" % c2, "add %dx" % p1], 0,
                      "Adding %d clears the minus %d, and taking %d x from both sides leaves the x's on one side." % (c2, c2, p1), rot=k)),
            B("%d plus %d is %d, and %d x take away %d x leaves %d x. So %d equals %d x." % (c1, c2, c1 + c2, p2, p1, d, c1 + c2, d),
              W("s1", "%d + %d = %d" % (c1, c2, c1 + c2)), W("e2", "%d = %dx" % (c1 + c2, d), label=True)),
            B("%d divided by %d is %d, so x is %d." % (c1 + c2, d, x, x), W("s2", "%d ÷ %d = %d" % (c1 + c2, d, x))),
            B("Now the sides. Each equal side: %d times %d plus %d is %d. The third side: %d times %d plus %d is %d." % (p1, x, c1, eq_side, p3, x, c3, third),
              W("s3", "%d × %d + %d = %d" % (p1, x, c1, eq_side)), W("s4", "%d × %d + %d = %d" % (p3, x, c3, third))),
            B("The perimeter is all three sides: %d plus %d plus %d is %d." % (eq_side, eq_side, third, per),
              W("s5", "%d + %d + %d = %d" % (eq_side, eq_side, third, per)), W("ans", "Perimeter = %s" % ans, "answer", True), MARK("ans", ans)),
            B("Check the other equal side: %d times %d minus %d is %d. The same." % (p2, x, c2, eq_side), W("c1", "%d × %d − %d = %d" % (p2, x, c2, eq_side))),
            B("The trap is to stop at x. x is %d, but the question wants the perimeter, %d centimetres." % (x, per)),
        ]
        note = "Yes! x = %d, the sides are %d, %d and %d cm, and the perimeter is %s." % (x, eq_side, eq_side, third, ans)
        key = ("h1a", p1, c1, p2, c2, p3, c3)
    else:
        a1, b1 = rng.choice([2, 3, 4]), rng.choice(range(1, 10))
        a2, b2 = rng.choice([1, 2, 3]), rng.choice(range(1, 12))
        x = rng.choice(range(3, 13))
        e = a1 * x + b1
        base = a2 * x + b2
        retry_unless(base != e and base < 2 * e)
        P = 2 * e + base
        kx = 2 * a1 + a2
        kc = 2 * b1 + b2
        need((P - kc) % kx == 0 and (P - kc) // kx == x, "x two ways")
        q = ("An isosceles triangle has two equal sides of (%dx + %d) cm each and a third side of (%dx + %d) cm. "
             "Its perimeter is %d cm. How long is the third side?" % (a1, b1, a2, b2, P))
        ans = cm(base)
        wrong = [
            (cm(x), "This is the value of x, not the third side. Put x back into (%dx + %d)." % (a2, b2), "(%d − %d) ÷ %d" % (P, kc, kx)),
            (cm(e), "This is one of the equal sides. The question asks for the third side.", "%d × %d + %d" % (a1, x, b1)),
        ]
        k1 = a1 + a2
        c1 = b1 + b2
        if (P - c1) % k1 == 0 and (P - c1) // k1 > 0:
            xs = (P - c1) // k1
            wrong.append((cm(a2 * xs + b2), "This counts only one of the equal sides in the perimeter, so x comes out as %d. There are two equal sides." % xs,
                          "%d × ((%d − %d − %d) ÷ (%d + %d)) + %d" % (a2, P, b1, b2, a1, a2, b2)))
        wrong.append((cm(P - e), "This takes one equal side from the perimeter. Both equal sides must come off.", "%d − (%d × %d + %d)" % (P, a1, x, b1)))
        steps = [
            "Perimeter: 2 × (%dx + %d) + (%dx + %d) = %dx + %d." % (a1, b1, a2, b2, kx, kc),
            "%dx + %d = %d, so %dx = %d − %d = %d." % (kx, kc, P, kx, P, kc, P - kc),
            "x = %d ÷ %d = %d." % (P - kc, kx, x),
            "Third side = %d × %d + %d = %d cm." % (a2, x, b2, base),
            "So the third side is %s." % ans,
        ]
        hints = [
            "Write the perimeter with x: two equal sides and the third side.",
            "Gather the x's and the numbers, set the total equal to %d, and solve for x." % P,
            "A similar one: equal sides (x + 2) and third side (x + 1) with perimeter 20 give 3x + 5 = 20, so x = 5.",
        ]
        beats = [
            B("An isosceles triangle: equal sides of %d x plus %d, a third side of %d x plus %d, and a perimeter of %d centimetres." % (a1, b1, a2, b2, P),
              W("q", "Equal sides (%dx + %d), third (%dx + %d), perimeter %d" % (a1, b1, a2, b2, P), "given", True),
              W("q2", "Third side = ?", label=True)),
            B("The perimeter is two equal sides and the third side.",
              W("e1", "2(%dx + %d) + %dx + %d = %d" % (a1, b1, a2, b2, P), label=True)),
            B("How many x's are there in all?",
              ask=ASK(["%d" % kx, "%d" % (a1 + a2), "%d" % (2 * a1)], 0,
                      "Two lots of %d x, and %d more: %d plus %d plus %d." % (a1, a2, a1, a1, a2), rot=k)),
            B("%d x's, and the numbers: 2 times %d plus %d is %d." % (kx, b1, b2, kc),
              W("s1", "2 × %d + %d = %d" % (b1, b2, kc)), W("e2", "%dx + %d = %d" % (kx, kc, P), label=True)),
            B("Take %d from both sides: %d minus %d is %d. Then %d divided by %d is %d, so x is %d." % (kc, P, kc, P - kc, P - kc, kx, x, x),
              W("s2", "%d − %d = %d" % (P, kc, P - kc)), W("s3", "%d ÷ %d = %d" % (P - kc, kx, x))),
            B("The third side: %d times %d plus %d is %d." % (a2, x, b2, base),
              W("s4", "%d × %d + %d = %d" % (a2, x, b2, base)), W("ans", "Third side = %s" % ans, "answer", True), MARK("ans", ans)),
            B("Check: each equal side is %d times %d plus %d, which is %d, and %d plus %d plus %d is %d." % (a1, x, b1, e, e, e, base, P),
              W("c1", "%d × %d + %d = %d" % (a1, x, b1, e)), W("c2", "%d + %d + %d = %d" % (e, e, base, P))),
            B("The trap is to stop at x, %d. Put it back to get the side: %d centimetres." % (x, base)),
        ]
        note = "Yes! x = %d, so the third side is %d × %d + %d = %d cm." % (x, a2, x, b2, base)
        key = ("h1b", a1, b1, a2, b2, x)
    guard(ans, wrong)
    return tpl, item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=key)


# ── H2. Exterior angle, two far angles that differ ───────────────────────────

def h_exterior_differ(rng, k):
    tpl = "ab"[k % 2]
    d = rng.choice(range(8, 41, 2))
    ext = rng.choice(range(92, 120, 2))
    small = (ext - d) // 2
    big = small + d
    third = 180 - ext
    retry_unless(third > big and small >= 12 and len({small, big, third}) == 3)
    need(small + big == ext and small + big + third == 180, "exterior split two ways")
    if tpl == "a":
        q = ("An exterior angle of a triangle is %d°. Of the two inside angles far from it, one is %d° more than the other. "
             "What is the largest inside angle of the triangle?" % (ext, d))
        ans_v, what = third, "Largest angle"
        wrong = [
            (deg(big), "This is the bigger of the two far angles. The inside angle beside the exterior angle is bigger still.", "(%d + %d) ÷ 2" % (ext, d)),
            (deg(ext), "This is the exterior angle. It is outside the triangle.", "%d" % ext),
            (deg(small), "This is the smaller far angle, the smallest angle of the triangle.", "(%d − %d) ÷ 2" % (ext, d)),
        ]
    else:
        q = ("An exterior angle of a triangle is %d°. Of the two inside angles far from it, one is %d° more than the other. "
             "What is the smallest inside angle of the triangle?" % (ext, d))
        ans_v, what = small, "Smallest angle"
        wrong = [
            (deg(ext // 2), "This halves %d° without first taking away the extra %d°. The two far angles are not equal." % (ext, d), "%d ÷ 2" % ext),
            (deg(big), "This is the bigger far angle, %d° more than the smaller one." % d, "(%d + %d) ÷ 2" % (ext, d)),
            (deg(third), "This is the inside angle beside the exterior angle, 180 − %d. It is the largest angle here." % ext, "180 − %d" % ext),
            (deg(ext - d), "This is both copies of the smaller angle together. Halve it.", "%d − %d" % (ext, d)),
        ]
    ans = deg(ans_v)
    guard(ans, wrong)
    hints = [
        "The exterior angle equals the two far inside angles added together.",
        "Take the extra %d° away from %d°; what is left is two copies of the smaller far angle." % (d, ext),
        "A similar one: an exterior angle of 100° whose far angles differ by 20° gives far angles of 40° and 60°.",
    ]
    steps = [
        "The far angles add up to %d: %d − %d = %d, and %d ÷ 2 = %d." % (ext, ext, d, ext - d, ext - d, small),
        "The far angles are %d and %d + %d = %d." % (small, small, d, big),
        "The third angle = 180 − %d = %d." % (ext, third),
        "So the %s inside angle is %s." % ("largest" if tpl == "a" else "smallest", ans),
    ]
    beats = [
        B("An exterior angle of %d degrees. Of the two far inside angles, one is %d degrees more than the other." % (ext, d),
          W("q", "Exterior angle %d°. Far angles differ by %d°." % (ext, d), "given", True), W("q2", "%s = ?" % what, label=True)),
        B("An exterior angle equals the two far inside angles added together. So those two add up to %d." % ext,
          W("l1", "The two far angles add up to %d°" % ext, label=True)),
        B("Take away the extra %d and two copies of the smaller angle are left. %d minus %d is %d." % (d, ext, d, ext - d),
          W("s1", "%d − %d = %d" % (ext, d, ext - d))),
        B("How do we get the smaller angle?",
          ask=ASK(["%d ÷ 2" % (ext - d), "%d ÷ 2" % ext, "%d × 2" % (ext - d)], 0,
                  "What is left is two equal copies, so halve it.", rot=k)),
        B("%d divided by 2 is %d. The bigger far angle is %d plus %d, which is %d." % (ext - d, small, small, d, big),
          W("s2", "%d ÷ 2 = %d" % (ext - d, small)), W("s3", "%d + %d = %d" % (small, d, big))),
        B("There is a third angle, beside the exterior angle on a straight line: 180 minus %d is %d." % (ext, third),
          W("s4", "180 − %d = %d" % (ext, third))),
        B("The three inside angles are %d, %d and %d. The %s is %d degrees." % (small, big, third, "largest" if tpl == "a" else "smallest", ans_v),
          W("ans", "%s = %s" % (what, ans), "answer", True), MARK("ans", ans)),
        B("Check: %d plus %d plus %d is 180." % (small, big, third), W("c1", "%d + %d + %d = 180" % (small, big, third))),
        B("So find all three angles before you pick. The exterior angle itself is outside the triangle."),
    ]
    note = "Yes! The angles are %d°, %d° and %d°, so the %s is %s." % (small, big, third, "largest" if tpl == "a" else "smallest", ans)
    return tpl, item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=("h2", ext, d, tpl))


# ── H3. Isosceles: perimeter, and the third side so much longer ──────────────

def h_iso_plus(rng, k):
    tpl = "ab"[k % 2]
    e = rng.choice(range(12, 60))
    x = rng.choice(range(3, 25))
    third = e + x
    retry_unless(third < 2 * e)
    P = 3 * e + x
    need((P - x) % 3 == 0 and (P - x) // 3 == e and e + e + third == P, "iso plus two ways")
    retry_unless(short(F(P, 3), F(P + x, 3)))
    u = rng.choice(["cm", "m"])
    thing = "banner" if u == "cm" else "plot of land"
    if tpl == "a":
        q = ("A triangular %s is isosceles. Its perimeter is %d %s, and its third side is %d %s longer than each of the "
             "equal sides. How long is each equal side?" % (thing, P, u, x, u))
        ans_v, what = e, "Each equal side"
        wrong = [
            (cm(F(P - x, 2), u), "This shares what is left between the 2 equal sides. The third side holds one equal length too, so share by 3.", "(%d − %d) ÷ 2" % (P, x)),
            (cm(F(P, 3), u), "This shares the perimeter equally and forgets the extra %d %s on the third side." % (x, u), "%d ÷ 3" % P),
            (cm(third, u), "This is the third side, %d %s longer. The question asks for each equal side." % (x, u), "(%d − %d) ÷ 3 + %d" % (P, x, x)),
            (cm(F(P + x, 3), u), "This adds the extra %d instead of taking it away." % x, "(%d + %d) ÷ 3" % (P, x)),
        ]
    else:
        q = ("A triangular %s is isosceles. Its perimeter is %d %s, and its third side is %d %s longer than each of the "
             "equal sides. How long is the third side?" % (thing, P, u, x, u))
        ans_v, what = third, "Third side"
        wrong = [
            (cm(e, u), "This is each equal side. The third side is %d %s longer." % (x, u), "(%d − %d) ÷ 3" % (P, x)),
            (cm(F(P, 3) + x, u), "This shares the whole perimeter by 3 before taking the extra %d away, so the extra is counted twice." % x, "%d ÷ 3 + %d" % (P, x)),
            (cm(F(P - x, 2) + x, u), "This shares what is left between 2 sides. There are 3 equal lengths in it.", "(%d − %d) ÷ 2 + %d" % (P, x, x)),
        ]
    for w in wrong:
        retry_unless(F(numbers_of(w[0])[0]) * 100 % 1 == 0 and (F(numbers_of(w[0])[0]) * 10).denominator == 1)
    ans = cm(ans_v, u)
    guard(ans, wrong)
    hints = [
        "Call each equal side one length. The third side is that length and %d %s more." % (x, u),
        "Take the extra %d %s off the perimeter; what is left is 3 equal lengths." % (x, u),
        "A similar one: perimeter 40 cm and the third side 4 cm longer. 40 − 4 = 36, and 36 ÷ 3 = 12 cm for each equal side.",
    ]
    steps = [
        "Take off the extra: %d − %d = %d %s." % (P, x, P - x, u),
        "That is 3 equal lengths: %d ÷ 3 = %d %s for each equal side." % (P - x, e, u),
        "Third side = %d + %d = %d %s; check %d + %d + %d = %d." % (e, x, third, u, e, e, third, P),
        ("So each equal side is %s." if tpl == "a" else "So the third side is %s.") % ans,
    ]
    beats = [
        B("An isosceles %s with a perimeter of %d %s. Its third side is %d %s longer than each equal side." % (thing, P, UNIT[u], x, UNIT[u]),
          W("q", "Isosceles, perimeter %d %s. Third side = equal side + %d %s" % (P, u, x, u), "given", True),
          W("q2", "Each equal side = ?" if tpl == "a" else "Third side = ?", label=True)),
        B("The perimeter is: equal side, equal side, and equal side plus %d. Take the extra %d off first." % (x, x),
          W("s1", "%d − %d = %d" % (P, x, P - x))),
        B("How many equal lengths make %d?" % (P - x),
          ask=ASK(["3", "2", "4"], 0, "The two equal sides, and the equal part of the third side: 3 lengths.", rot=k)),
        B("%d divided by 3 is %d. Each equal side is %d %s." % (P - x, e, e, UNIT[u]), W("s2", "%d ÷ 3 = %d" % (P - x, e))),
        B("The third side is %d more: %d plus %d is %d." % (x, e, x, third), W("s3", "%d + %d = %d" % (e, x, third))),
        B(("So each equal side is %d %s." if tpl == "a" else "So the third side is %d %s.") % (ans_v, UNIT[u]),
          W("ans", "%s = %s" % (what, ans), "answer", True), MARK("ans", ans)),
        B("Check the perimeter: %d plus %d plus %d is %d." % (e, e, third, P), W("c1", "%d + %d + %d = %d" % (e, e, third, P))),
        B("The trap is to share by 2. There are three equal lengths once the extra is taken off."),
    ]
    note = "Yes! (%d − %d) ÷ 3 = %d, so the sides are %d, %d and %d %s." % (P, x, e, e, e, third, u)
    return tpl, item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=("h3", e, x, tpl))


# ── H4. Angles written with a letter ─────────────────────────────────────────

def h_angle_letter(rng, k):
    tpl = "ab"[k % 2]
    m = rng.choice([2, 3, 4])
    d = rng.choice(range(10, 61, 5))
    total = m + 2
    retry_unless((180 - d) % total == 0)
    x = (180 - d) // total
    angs = [x, m * x, x + d]
    retry_unless(len(set(angs)) == 3 and x >= 10)
    big = max(angs)
    need(sum(angs) == 180 and F(180 - d, total) == x, "letter angles two ways")
    mword = {2: "twice", 3: "3 times", 4: "4 times"}[m]
    if tpl == "a":
        q = ("In a triangle, one angle is %s the smallest angle, and the third angle is %d° more than the smallest angle. "
             "What is the largest angle of the triangle?" % (mword, d))
        given = "Angles: smallest, %d × smallest, smallest + %d°. Largest?" % (m, d)
    else:
        q = ("A triangular roof truss has one angle that is %s its smallest angle. Its third angle is %d° more than the "
             "smallest. What is the largest angle of the truss?" % (mword, d))
        given = "Angles: smallest, %d × smallest, smallest + %d°. Largest?" % (m, d)
    ans = deg(big)
    wrong = [
        (deg(x), "This is the smallest angle, x. The question asks for the largest.", "(180 − %d) ÷ (%d + 2)" % (d, m)),
    ]
    mid = sorted(angs)[1]
    if mid == m * x:
        wrong.append((deg(mid), "This is the middle angle, %d times x. Another angle is bigger." % m, "%d × (180 − %d) ÷ (%d + 2)" % (m, d, m)))
    else:
        wrong.append((deg(mid), "This is the middle angle, x + %d. Another angle is bigger." % d, "(180 − %d) ÷ (%d + 2) + %d" % (d, m, d)))
    if 180 % total == 0:
        y = 180 // total
        big2 = max(y, m * y)
        wrong.append((deg(big2), "This leaves out the extra %d°, sharing all 180° into %d equal parts." % (d, total), "%d × 180 ÷ (%d + 2)" % (m, m) if big2 == m * y else "180 ÷ (%d + 2)" % m))
    if (180 - d) % (m + 1) == 0:
        z = (180 - d) // (m + 1)
        wrong.append((deg(max(m * z, z + d)), "This counts only %d lots of x. There are %d: x, %dx and the x in x + %d." % (m + 1, total, m, d),
                      ("%d × (180 − %d) ÷ (%d + 1)" % (m, d, m)) if m * z >= z + d else ("(180 − %d) ÷ (%d + 1) + %d" % (d, m, d))))
    wrong.append((deg(180 - x), "This takes the smallest angle from 180°. That is the other two angles together.", "180 − (180 − %d) ÷ (%d + 2)" % (d, m)))
    guard(ans, wrong)
    hints = [
        "Call the smallest angle x. Then write the other two angles with x.",
        "The angles are x, %dx and x + %d. They add up to 180°." % (m, d),
        "A similar one: angles x, 2x and x + 20 give 4x + 20 = 180, so x = 40 and the angles are 40°, 80° and 60°.",
    ]
    steps = [
        "Angles: x, %dx and x + %d, so x + %dx + x + %d = 180, which is %dx + %d = 180." % (m, d, m, d, total, d),
        "%dx = 180 − %d = %d, so x = %d ÷ %d = %d." % (total, d, 180 - d, 180 - d, total, x),
        "The angles are %d, %d × %d = %d and %d + %d = %d." % (x, m, x, m * x, x, d, x + d),
        "So the largest angle is %s." % ans,
    ]
    beats = [
        B("One angle is %s the smallest, and the third is %d degrees more than the smallest. We want the largest angle." % (mword, d),
          W("q", given, "given", True)),
        B("Every angle is described using the smallest. Give it a name: x.",
          W("l1", "Angles: x, %dx, x + %d" % (m, d), label=True)),
        B("What do the three angles of a triangle add up to?",
          ask=ASK(["180 degrees", "360 degrees", "90 degrees"], 0, "The angles of every triangle add up to 180 degrees.", rot=k)),
        B("So x, plus %d x, plus x plus %d, equals 180. That is %d x plus %d." % (m, d, total, d),
          W("e1", "x + %dx + x + %d = 180" % (m, d), label=True), W("e2", "%dx + %d = 180" % (total, d), label=True)),
        B("Take %d from both sides: 180 minus %d is %d. Then %d divided by %d is %d, so x is %d." % (d, d, 180 - d, 180 - d, total, x, x),
          W("s1", "180 − %d = %d" % (d, 180 - d)), W("s2", "%d ÷ %d = %d" % (180 - d, total, x))),
        B("Now build the angles: %d, then %d times %d is %d, and %d plus %d is %d." % (x, m, x, m * x, x, d, x + d),
          W("s3", "%d × %d = %d" % (m, x, m * x)), W("s4", "%d + %d = %d" % (x, d, x + d))),
        B("The largest of %d, %d and %d is %d degrees." % (x, m * x, x + d, big),
          W("ans", "Largest angle = %s" % ans, "answer", True), MARK("ans", ans)),
        B("Check: %d plus %d plus %d is 180." % (x, m * x, x + d), W("c1", "%d + %d + %d = 180" % (x, m * x, x + d))),
        B("The trap is to stop at x. x is the smallest angle; read the question again before you pick."),
    ]
    note = "Yes! x = %d, so the angles are %d°, %d° and %d°, and the largest is %s." % (x, x, m * x, x + d, ans)
    return tpl, item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=("h4", m, d))


# ── H5. A height found from the area ─────────────────────────────────────────

def h_height(rng, k):
    tpl = "ab"[k % 2]
    if tpl == "a":
        b = rng.choice(range(12, 41))
        h = rng.choice(range(8, 31))
        c = rng.choice(range(10, 41))
        retry_unless(c > h and c != b and (b * h) % 2 == 0 and (b * h) % c == 0)
        A = b * h // 2
        h2 = b * h // c
        need(F(c * h2, 2) == A and F(2 * A, c) == h2, "height two ways")
        retry_unless(h2 != h and h2 != b and short(F(A, c), F(h * c, b)))
        q = ("A triangle has a base of %d cm, and its height to that base is %d cm. Another side of the same triangle is "
             "%d cm long. What is the height drawn to the %d cm side?" % (b, h, c, c))
        ans = cm(h2)
        wrong = [
            (cm(F(A, c)), "This divides the area by %d but forgets the ½: %d is half of %d times the height." % (c, A, c), "%d ÷ %d" % (A, c)),
            (cm(F(h * c, b)), "This scales back to front. The %d cm side is %s than the base, so its height is %s." % (c, "shorter" if c < b else "longer", "taller" if c < b else "shorter"), "%d × %d ÷ %d" % (h, c, b)),
            (cm(A), "This is the area of the triangle, not a height.", "%d × %d ÷ 2" % (b, h)),
        ]
        for w in wrong:
            retry_unless((F(numbers_of(w[0])[0]) * 100).denominator == 1)
        hints = [
            "Any side can be the base, with its own height. The area stays the same.",
            "Find the area from the %d cm base first, then use it with the %d cm side." % (b, c),
            "A similar one: base 10 cm, height 6 cm gives an area of 30 sq cm. With a 12 cm side as base, 12 × height = 60, so the height is 5 cm.",
        ]
        steps = [
            "Area = ½ × %d × %d = %d sq cm." % (b, h, A),
            "With the %d cm side as base: ½ × %d × height = %d, so %d × height = %d." % (c, c, A, c, 2 * A),
            "Height = %d ÷ %d = %d cm." % (2 * A, c, h2),
            "So the height to the %d cm side is %s." % (c, ans),
        ]
        beats = [
            B("A triangle with a base of %d centimetres and a height of %d. Another side is %d centimetres. We want the height to that side." % (b, h, c),
              W("q", "Base %d cm, height %d cm. Height to the %d cm side?" % (b, h, c), "given", True)),
            B("Any side can be the base, each with its own height. What stays the same?",
              W("l1", "Area = ½ × base × height", label=True),
              ask=ASK(["the area", "the height", "the base"], 0, "It is the same triangle, so its area does not change.", rot=k)),
            B("Half of %d times %d is %d. The area is %d square centimetres." % (b, h, A, A),
              W("s1", "½ × %d × %d = %d" % (b, h, A))),
            B("Now the %d centimetre side as the base. Half of %d, times its height, must also be %d. So %d times the height is twice %d, which is %d." % (c, c, A, c, A, 2 * A),
              W("s2", "2 × %d = %d" % (A, 2 * A))),
            B("%d divided by %d is %d." % (2 * A, c, h2), W("s3", "%d ÷ %d = %d" % (2 * A, c, h2))),
            B("So the height to the %d centimetre side is %d centimetres." % (c, h2), W("ans", "Height = %s" % ans, "answer", True), MARK("ans", ans)),
            B("Check: half of %d times %d is %d, the same area." % (c, h2, A), W("c1", "½ × %d × %d = %d" % (c, h2, A))),
            B("The trap is to divide the area by the side and forget the half. Double the area first."),
        ]
        note = "Yes! The area is %d sq cm, so %d × height = %d and the height is %s." % (A, c, 2 * A, ans)
        key = ("h5a", b, h, c)
    else:
        b = rng.choice(range(10, 41))
        h2 = rng.choice(range(8, 41))
        retry_unless(b != h2 and (b * h2) % 2 == 0)
        A = b * h2 // 2
        need(2 * A == b * h2 and F(2 * A, b) == h2, "other side two ways")
        retry_unless(short(F(A, b)) and A - b > 0)
        name, he, his, him = person(rng)
        q = ("%s's garden has a right-angled triangular corner plot of area %d sq m. One of the two sides at the right angle "
             "is %d m. How long is the other side at the right angle?" % (name, A, b))
        ans = cm(h2, "m")
        wrong = [
            (cm(F(A, b), "m"), "This divides the area by %d but forgets that the triangle is half of the rectangle: double the area first." % b, "%d ÷ %d" % (A, b)),
            (cm(2 * A, "m"), "This doubles the area but does not divide by the %d m side." % b, "2 × %d" % A),
            (cm(A - b, "m"), "This takes %d from the area. The area is half of one side times the other." % b, "%d − %d" % (A, b)),
        ]
        for w in wrong:
            retry_unless((F(numbers_of(w[0])[0]) * 100).denominator == 1 and numbers_of(w[0])[0] > 0)
        hints = [
            "A right-angled triangle is half of a rectangle with the same two short sides.",
            "So the rectangle would have an area of 2 × %d sq m, and one of its sides is %d m." % (A, b),
            "A similar one: a right-angled triangle of area 30 sq m with one short side 6 m: 6 × other = 60, so the other side is 10 m.",
        ]
        steps = [
            "Area = ½ × %d × other side = %d." % (b, A),
            "So %d × other side = 2 × %d = %d." % (b, A, 2 * A),
            "Other side = %d ÷ %d = %d m." % (2 * A, b, h2),
            "So the other side is %s." % ans,
        ]
        beats = [
            B("A right-angled triangle of area %d square metres, with one short side of %d metres. We want the other short side." % (A, b),
              W("q", "Right-angled, area %d sq m, one short side %d m" % (A, b), "given", True), W("q2", "Other short side = ?", label=True)),
            B("The triangle is half of a rectangle with the same two short sides. So the rectangle's area is?",
              W("l1", "Area = ½ × side × other side", label=True),
              ask=ASK(["2 × %d" % A, "%d ÷ 2" % A, "%d" % A], 0, "The triangle is half the rectangle, so the rectangle is twice the triangle.", rot=k)),
            B("2 times %d is %d square metres." % (A, 2 * A), W("s1", "2 × %d = %d" % (A, 2 * A))),
            B("The rectangle's sides multiply to %d, and one is %d. %d divided by %d is %d." % (2 * A, b, 2 * A, b, h2),
              W("s2", "%d ÷ %d = %d" % (2 * A, b, h2))),
            B("So the other side is %d metres." % h2, W("ans", "Other side = %s" % ans, "answer", True), MARK("ans", ans)),
            B("Check: half of %d times %d is %d." % (b, h2, A), W("c1", "½ × %d × %d = %d" % (b, h2, A))),
            B("So to go back from an area, double it first, then divide by the side you know."),
        ]
        note = "Yes! %d × other side = 2 × %d = %d, so the other side is %s." % (b, A, 2 * A, ans)
        key = ("h5b", b, h2)
    guard(ans, wrong)
    return tpl, item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=key)


# (type id, difficulty, how many, function)
TYPES = [
    ("right-triangle-third-angle", "Easy", 3, e_right_third),
    ("isosceles-base-angles", "Easy", 3, e_iso_base),
    ("exterior-angle-from-far", "Easy", 2, e_exterior),
    ("equilateral-side", "Easy", 2, e_equilateral),
    ("right-triangle-area", "Easy", 2, e_right_area),
    ("angles-in-ratio", "Medium", 4, m_ratio),
    ("third-angle-by-relation", "Medium", 3, m_third_rel),
    ("isosceles-odd-angle", "Medium", 3, m_iso_vertex),
    ("exterior-angle-far-angle", "Medium", 2, m_exterior),
    ("third-side-range", "Medium", 3, m_inequality),
    ("isosceles-perimeter", "Medium", 3, m_iso_perimeter),
    ("classify-by-angles", "Medium", 2, m_classify),
    ("isosceles-sides-algebra", "Hard", 3, h_iso_algebra),
    ("exterior-angle-differ", "Hard", 3, h_exterior_differ),
    ("isosceles-third-side-longer", "Hard", 3, h_iso_plus),
    ("angles-with-a-letter", "Hard", 3, h_angle_letter),
    ("height-from-area", "Hard", 3, h_height),
]
