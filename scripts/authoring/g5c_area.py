"""Grade 5 Area and perimeter: exam-level Medium and Hard questions (round two, G5C), computed here.

Round one (g5_exam_area.py) wrote 30 Hard questions of ten types (paths of one width, crossing
roads, tiling, corner squares, an L-shaped plot cut from a rectangle, fencing, carpets, a wire
bent into a square, a rectangle from its perimeter). These are different types: two rooms joined
into one floor, a square from its perimeter or its area, a rectangle whose length is a few metres
more than its breadth, painting a wall with a window, cards cut from a sheet, two shapes with the
same perimeter or the same area, lawns with flower beds, a path with two different widths, the
change in area when the sides change, the four walls of a room, and sides in a ratio.

Each type function draws clean numbers, computes the answer exactly, builds each wrong choice as a
slip (text, note, calc): `calc` is the slip's arithmetic with the question's numbers, and the build
recomputes it from the string (examlib.strict_problems). The answer is re-derived a second way and
asserted, and every figure's parts are checked to add up to the whole.

Living Maths (geometry board): most lessons open with a rectangle figure whose sides the question
states, and their first working line is that rectangle's area (or perimeter), so the board animates
that step and hands back to the lesson. The square and "length = breadth + d" lessons draw no figure
and follow, line for line, the routes the board's round-three readers take (squareBack,
squareTrial, diffRect: design/living-maths/boards/area-angles-round3.md).
"""
from examlib import ASK, B, FIG, MARK, NOTE, W, item, n, need, person, retry_unless

NODE = "gr5_area"

UNIT_WORD = {"m": "metres", "cm": "centimetres"}
SQ_WORD = {"m": "square metres", "cm": "square centimetres"}


def sqm(x, u="m"):
    return "%s sq %s" % (n(x), u)


def ln(x, u="m"):
    return "%s %s" % (n(x), u)


def rs(x):
    return "₹%s" % n(x)


def metres(x, u="m"):
    """'1 metre', '5 metres' for the teacher's words."""
    word = UNIT_WORD[u]
    return "%s %s" % (n(x), word[:-1] if x == 1 else word)


def rect(L, Bd, u, inside):
    return FIG("f1", {"kind": "rectangle", "length": ln(L, u), "breadth": ln(Bd, u), "inside": inside})


def area_beat(L, Bd, what, u="m", note=None, lid="a0"):
    A = L * Bd
    return B("First the %s. Its area is length times breadth: %s times %s is %s %s." % (what, n(L), n(Bd), n(A), SQ_WORD[u]),
             W(lid, "%s × %s = %s" % (n(L), n(Bd), n(A))), NOTE(lid, "= %s" % n(A), note or what))


# ── M1. Two rectangular parts joined into one floor ──────────────────────────

def m_two_parts(rng, k):
    tpl = "ab"[k % 2]
    L1 = rng.choice(range(10, 31))
    B1 = rng.choice(range(6, 21))
    L2 = rng.choice(range(3, 13))
    B2 = rng.choice(range(2, 10))
    retry_unless(L1 > B1 and L2 < L1 and B2 < B1 and L2 > B2)
    A1, A2 = L1 * B1, L2 * B2
    A = A1 + A2
    need(A == (L1 * B1 + L2 * B2) and A - A2 == A1, "two parts two ways")
    c = rng.choice([40, 50, 60, 75, 80, 90, 120])
    place, part2 = rng.choice([("school hall", "stage"), ("house", "verandah"), ("shop", "store room"), ("library", "reading corner")])
    q_story = ("The floor of a %s is made of two rectangular parts joined together: the main part is %d m long and %d m wide, "
               "and the %s is %d m long and %d m wide." % (place, L1, B1, part2, L2, B2))
    if tpl == "a":
        q = q_story + " What is the area of the whole floor?"
        ans = sqm(A)
        wrong = [
            (sqm((L1 + L2) * (B1 + B2)), "This adds the lengths and the breadths as if the parts made one big rectangle. They do not: find each part's area and add.",
             "(%d + %d) × (%d + %d)" % (L1, L2, B1, B2)),
            (sqm(A1 - A2), "This takes the %s away. It is part of the floor, so add it." % part2, "%d × %d − %d × %d" % (L1, B1, L2, B2)),
            (sqm(A1), "This is only the main part. The %s is part of the floor too." % part2, "%d × %d" % (L1, B1)),
            (sqm(L1 * B2 + L2 * B1), "This multiplies the length of one part by the breadth of the other.", "%d × %d + %d × %d" % (L1, B2, L2, B1)),
        ]
        last = "So the whole floor has an area of %s." % ans
    else:
        q = q_story + " What is the cost of carpeting the whole floor at ₹%d per square metre?" % c
        ans = rs(A * c)
        wrong = [
            (rs((L1 + L2) * (B1 + B2) * c), "This treats the two parts as one big rectangle. Find each part's area and add.",
             "(%d + %d) × (%d + %d) × %d" % (L1, L2, B1, B2, c)),
            (rs(A1 * c), "This carpets only the main part. The %s needs carpet too." % part2, "%d × %d × %d" % (L1, B1, c)),
            (rs((A1 - A2) * c), "This takes the %s away instead of adding it." % part2, "(%d × %d − %d × %d) × %d" % (L1, B1, L2, B2, c)),
            (rs(A + c), "This adds the price instead of multiplying by it.", "%d × %d + %d × %d + %d" % (L1, B1, L2, B2, c)),
        ]
        last = "So carpeting costs %s." % ans
    hints = [
        "The floor is two rectangles. Find the area of each one, then put them together.",
        "The main part is %d × %d square metres. Work out the %s the same way." % (L1, B1, part2),
        "A similar one: a room 10 m by 6 m joined to a porch 3 m by 2 m has a floor of 60 + 6 = 66 sq m.",
    ]
    steps = [
        "Main part = %d × %d = %d sq m." % (L1, B1, A1),
        "%s = %d × %d = %d sq m." % (part2.capitalize(), L2, B2, A2),
        "Whole floor = %d + %d = %d sq m." % (A1, A2, A),
    ]
    if tpl == "b":
        steps.append("Cost = %d × %d = ₹%d." % (A, c, A * c))
    steps.append(last)
    beats = [
        B("A %s floor has two rectangular parts: a main part %d metres by %d metres, and a %s %d metres by %d metres. %s" % (
            place, L1, B1, part2, L2, B2, "We want the whole floor's area." if tpl == "a" else "We want the cost of carpeting it all."),
          W("q", "Main part %d m × %d m, %s %d m × %d m" % (L1, B1, part2, L2, B2), "given", True),
          W("q2", "Area of the floor = ?" if tpl == "a" else "Cost at ₹%d per sq m = ?" % c, label=True),
          rect(L1, B1, "m", "main part")),
        area_beat(L1, B1, "main part"),
        B("Can we add the two lengths and the two breadths and multiply?",
          ask=ASK(["No: find each area, then add", "Yes: one big rectangle", "Yes: add all four sides"], 0,
                  "The two parts do not make one big rectangle, so work out each part on its own.", rot=k)),
        B("The %s: %d times %d is %d square metres." % (part2, L2, B2, A2), W("s1", "%d × %d = %d" % (L2, B2, A2)), NOTE("s1", "= %d" % A2, part2)),
        B("Together: %d plus %d is %d square metres." % (A1, A2, A), W("s2", "%d + %d = %d" % (A1, A2, A))),
    ]
    if tpl == "a":
        beats.append(B("So the whole floor is %d square metres." % A, W("ans", "Area of the floor = %s" % ans, "answer", True), MARK("ans", ans)))
    else:
        beats.append(B("Each square metre costs %d rupees: %d times %d is %d." % (c, A, c, A * c),
                       W("s3", "%d × %d = %d" % (A, c, A * c)), W("ans", "Cost = %s" % ans, "answer", True), MARK("ans", ans)))
    beats += [
        B("Check: the whole floor must be more than the main part alone, %d, and it is." % A1),
        B("So for a floor made of parts, find each part's area and add them."),
    ]
    note = ("Yes! %d + %d = %d sq m." % (A1, A2, A)) if tpl == "a" else ("Yes! The floor is %d sq m, and %d × ₹%d = ₹%d." % (A, A, c, A * c))
    return tpl, item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=("two", L1, B1, L2, B2, tpl))


# ── M2. A square from its perimeter (round-three squareBack route) ────────────

def m_square_back(rng, k):
    tpl = "ab"[k % 2]
    s = rng.choice(range(7, 41))
    u = "m" if tpl == "b" else rng.choice(["m", "cm"])
    P = 4 * s
    A = s * s
    need(A * 16 == P * P, "square two ways")
    c = rng.choice([5, 8, 10, 12, 15, 20, 25])
    if tpl == "a":
        what = rng.choice(["square photo frame", "square tile", "square card"]) if u == "cm" else rng.choice(["square garden", "square plot", "square courtyard"])
        q = "The perimeter of a %s is %d %s. What is its area?" % (what, P, u)
        ans = sqm(A, u)
        wrong = [
            (sqm((P // 2) ** 2, u), "This takes half the perimeter as the side. A square has four equal sides, so divide by 4.", "(%d ÷ 2) × (%d ÷ 2)" % (P, P)),
            (sqm(s * 4, u), "This multiplies the side by 4 again. Area is side times side.", "%d × 4" % s),
            (sqm(P * P, u), "This multiplies the perimeter by itself. Find the side first.", "%d × %d" % (P, P)),
            (sqm(P * 4, u), "This multiplies the perimeter by 4 instead of dividing.", "%d × 4" % P),
        ]
        given = "Square, perimeter %d %s. Area = ?" % (P, u)
    else:
        what = rng.choice(["square lawn", "square park", "square playground"])
        q = "The perimeter of a %s is %d m. What is the cost of turfing it at ₹%d per square metre?" % (what, P, c)
        ans = rs(A * c)
        wrong = [
            (rs((P // 2) ** 2 * c), "This takes half the perimeter as the side. A square has four equal sides.", "(%d ÷ 2) × (%d ÷ 2) × %d" % (P, P, c)),
            (rs(P * c), "This pays for the perimeter. Turf covers the whole area.", "%d × %d" % (P, c)),
            (rs(s * c), "This pays for one side only. Turf covers side times side.", "%d × %d" % (s, c)),
            (rs(s * 4 * c), "This multiplies the side by 4 again. Area is side times side.", "%d × 4 × %d" % (s, c)),
        ]
        given = "Square, perimeter %d m. Area = ?" % P
    hints = [
        "A square has four equal sides. Find one side from the perimeter first.",
        "The side is %d ÷ 4. Then the area is side times side." % P,
        "A similar one: a square with a perimeter of 36 m has sides of 9 m and an area of 81 sq m.",
    ]
    steps = [
        "Side = %d ÷ 4 = %d %s." % (P, s, u),
        "Area = %d × %d = %d sq %s." % (s, s, A, u),
    ]
    if tpl == "b":
        steps.append("Cost = %d × %d = ₹%d." % (A, c, A * c))
        steps.append("So turfing costs %s." % ans)
    else:
        steps.append("So the area is %s." % ans)
    beats = [
        B("A square has a perimeter of %d %s. %s" % (P, UNIT_WORD[u], "What is its area?" if tpl == "a" else "We want the cost of turfing it, so first its area."),
          W("q", given, "given", True)),
        B("Area needs the side, and we only have the perimeter. So: first the side, then the area.",
          W("l1", "perimeter, then side, then area", label=True)),
        B("A square has 4 equal sides. How do we get one side from the perimeter?",
          ask=ASK(["%d ÷ 4" % P, "%d ÷ 2" % P, "%d × 4" % P], 0, "Four equal sides make the perimeter, so share it by 4.", rot=k)),
        B("%d divided by 4 is %d. Each side is %d %s." % (P, s, s, UNIT_WORD[u]), W("s1", "%d ÷ 4 = %d" % (P, s))),
        B("The area is side times side: %d times %d is %d %s." % (s, s, A, SQ_WORD[u]), W("s2", "%d × %d = %d" % (s, s, A))),
    ]
    if tpl == "a":
        beats.append(B("So the area is %d %s." % (A, SQ_WORD[u]), W("ans", "Area = %s" % ans, "answer", True), MARK("ans", ans)))
    else:
        beats.append(B("Each square metre costs %d rupees: %d times %d is %d." % (c, A, c, A * c),
                       W("s3", "%d × %d = %d" % (A, c, A * c)), W("ans", "Cost = %s" % ans, "answer", True), MARK("ans", ans)))
    beats += [
        B("Check the first step: 4 sides of %d make %d, the perimeter we were given." % (s, P), W("c1", "4 × %d = %d" % (s, P))),
        B("So for a square: divide the perimeter by 4 for the side, then multiply the side by itself."),
    ]
    note = ("Yes! Each side is %d ÷ 4 = %d %s, and %d × %d = %d sq %s." % (P, s, u, s, s, A, u)) if tpl == "a" else \
        ("Yes! The side is %d m, the area %d sq m, and %d × ₹%d = ₹%d." % (s, A, A, c, A * c))
    return tpl, item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=("sqb", s, u, tpl))


# ── M3. A rectangle whose length is so much more than its breadth (diffRect route) ──

def m_diff_rect(rng, k):
    tpl = "ab"[k % 2]
    Bd = rng.choice(range(5, 31))
    d = rng.choice([2, 4, 6, 8, 10, 12])  # even, so half the perimeter halves cleanly for the first slip
    L = Bd + d
    u = rng.choice(["m", "cm"])
    P = 2 * (L + Bd)
    A = L * Bd
    half = P // 2
    twice = half - d
    need(twice == 2 * Bd and L - Bd == d and 2 * (L + Bd) == P, "sides from perimeter two ways")
    what = rng.choice(["rectangular garden", "rectangular field", "rectangular plot"]) if u == "m" else rng.choice(["rectangular card", "rectangular photo", "rectangular tile"])
    if tpl == "a":
        q = "The perimeter of a %s is %d %s, and its length is %d %s more than its breadth. What is its area?" % (what, P, u, d, u)
        rel = "length = breadth + %d %s" % (d, u)
    else:
        q = "The perimeter of a %s is %d %s, and its breadth is %d %s less than its length. What is its area?" % (what, P, u, d, u)
        rel = "breadth = length − %d %s" % (d, u)
    ans = sqm(A, u)
    # The steps halve, take off (or give) the extra, halve, then the other side.
    first = Bd if tpl == "a" else L
    second = L if tpl == "a" else Bd
    mid = twice if tpl == "a" else half + d
    need(mid == 2 * first, "two of the first side")
    wrong = [
        (sqm((half // 2) * (half // 2 + d) if tpl == "a" else (half // 2) * (half // 2 - d), u),
         "This halves %d straight away and forgets to take the extra %d off first." % (half, d) if tpl == "a" else
         "This halves %d straight away and forgets to add the extra %d first." % (half, d),
         ("(%d ÷ 2) × (%d ÷ 2 + %d)" % (half, half, d)) if tpl == "a" else ("(%d ÷ 2) × (%d ÷ 2 − %d)" % (half, half, d))),
        (sqm(L * Bd * 2, u), "This doubles the area at the end. Length times breadth is already the area.", "%d × %d × 2" % (L, Bd)),
        (sqm(half * Bd, u), "This multiplies half the perimeter by the breadth. Half the perimeter is the length and the breadth together.",
         "%d ÷ 2 × %d" % (P, Bd)),
        (sqm(Bd * Bd, u), "This uses the breadth twice. The length is %d more." % d, "%d × %d" % (Bd, Bd)),
    ]
    hints = [
        "Half the perimeter is one length and one breadth.",
        "Half of %d is %d. The length and breadth differ by %d, so take that off (or add it) and halve." % (P, half, d),
        "A similar one: perimeter 30 m, length 3 m more than the breadth. Half is 15, 15 − 3 = 12, so the breadth is 6 m, the length 9 m, and the area 54 sq m.",
    ]
    if tpl == "a":
        steps = [
            "Length + breadth = %d ÷ 2 = %d %s." % (P, half, u),
            "Two breadths = %d − %d = %d, so breadth = %d ÷ 2 = %d %s." % (half, d, twice, twice, Bd, u),
            "Length = %d + %d = %d %s." % (Bd, d, L, u),
            "Area = %d × %d = %d sq %s." % (L, Bd, A, u),
            "So the area is %s." % ans,
        ]
    else:
        steps = [
            "Length + breadth = %d ÷ 2 = %d %s." % (P, half, u),
            "Two lengths = %d + %d = %d, so length = %d ÷ 2 = %d %s." % (half, d, mid, mid, L, u),
            "Breadth = %d − %d = %d %s." % (L, d, Bd, u),
            "Area = %d × %d = %d sq %s." % (L, Bd, A, u),
            "So the area is %s." % ans,
        ]
    beats = [
        B("A rectangle has a perimeter of %d %s, and its %s. We want its area." % (
            P, UNIT_WORD[u], ("length is %d %s more than its breadth" % (d, UNIT_WORD[u])) if tpl == "a" else ("breadth is %d %s less than its length" % (d, UNIT_WORD[u]))),
          W("q", "Rectangle: perimeter %d %s, %s" % (P, u, rel), "given", True),
          W("q1", "Area = ?", "given", True)),
        B("Half of the perimeter is one length plus one breadth. Half of %d is %d." % (P, half), W("s1", "%d ÷ 2 = %d" % (P, half))),
    ]
    if tpl == "a":
        beats += [
            B("The length is a breadth with %d extra. If we take that extra away from %d, what is left?" % (d, half),
              ask=ASK(["two breadths", "one breadth", "two lengths"], 0, "Without the extra, the length is as long as a breadth, so two breadths are left.", rot=k)),
            B("%d minus %d is %d, and that is two breadths." % (half, d, twice), W("s2", "%d − %d = %d" % (half, d, twice))),
            B("So one breadth is half of %d, which is %d. The length is %d plus %d, which is %d." % (twice, Bd, Bd, d, L),
              W("s3", "%d ÷ 2 = %d" % (twice, Bd)), W("s4", "%d + %d = %d" % (Bd, d, L))),
        ]
    else:
        beats += [
            B("The breadth is a length with %d missing. If we give the breadth that %d back, what do we have?" % (d, d),
              ask=ASK(["two lengths", "two breadths", "one length"], 0, "With the missing part back, the breadth is as long as a length, so we have two lengths.", rot=k)),
            B("%d plus %d is %d, and that is two lengths." % (half, d, mid), W("s2", "%d + %d = %d" % (half, d, mid))),
            B("So one length is half of %d, which is %d. The breadth is %d minus %d, which is %d." % (mid, L, L, d, Bd),
              W("s3", "%d ÷ 2 = %d" % (mid, L)), W("s4", "%d − %d = %d" % (L, d, Bd))),
        ]
    beats += [
        B("Now the area, length times breadth: %d times %d is %d %s." % (L, Bd, A, SQ_WORD[u]),
          W("s5", "%d × %d = %d" % (L, Bd, A)), W("ans", "Area = %s" % ans, "answer", True), MARK("ans", ans)),
        B("Check: %d plus %d is %d, and twice %d is %d. Both clues fit." % (L, Bd, half, half, P), W("c1", "2 × (%d + %d) = %d" % (L, Bd, P))),
        B("So: halve the perimeter, deal with the extra, halve again. Then it is length times breadth."),
    ]
    note = "Yes! The rectangle is %d %s by %d %s, so the area is %d × %d = %d sq %s." % (L, u, Bd, u, L, Bd, A, u)
    return tpl, item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=("diff", Bd, d, u, tpl))


# ── M4. Painting a wall with a window or door ────────────────────────────────

def m_wall(rng, k):
    tpl = "ab"[k % 2]
    L = rng.choice(range(5, 16))
    H = rng.choice([3, 4, 5])
    wl = rng.choice([1, 2, 3])
    wh = rng.choice([1, 2])
    retry_unless(wl < L and wh < H and wl * wh < L * H)
    c = rng.choice([12, 15, 18, 20, 25, 30, 35, 40])
    wall, hole = L * H, wl * wh
    paint = wall - hole
    need(paint + hole == L * H, "wall two ways")
    name, he, his, him = person(rng)
    gap = "window" if tpl == "a" else "door"
    q = ("%s wants to paint one wall of %s room. The wall is %d m long and %d m high, and it has a %s %d m wide and %d m high. "
         "Painting costs ₹%d per square metre. What will it cost to paint the wall?" % (name, his, L, H, gap, wl, wh, c))
    ans = rs(paint * c)
    wrong = [
        (rs(wall * c), "This paints the %s too. Take its area away first." % gap, "%d × %d × %d" % (L, H, c)),
        (rs((wall + hole) * c), "This adds the %s's area instead of taking it away." % gap, "(%d × %d + %d × %d) × %d" % (L, H, wl, wh, c)),
        (rs((wall - wl - wh) * c), "This takes away the %s's width and height. Take away its area: width times height." % gap,
         "(%d × %d − %d − %d) × %d" % (L, H, wl, wh, c)),
        (rs(2 * (L + H) * c), "This uses the distance round the wall. Paint covers the whole wall, so use its area.", "2 × (%d + %d) × %d" % (L, H, c)),
    ]
    hints = [
        "Paint covers the wall but not the %s." % gap,
        "The wall is %d × %d square metres. Take away the %s, %d × %d square metres." % (L, H, gap, wl, wh),
        "A similar one: a wall 6 m by 3 m with a window 2 m by 1 m leaves 18 − 2 = 16 sq m to paint. At ₹10 a square metre that is ₹160.",
    ]
    steps = [
        "Wall = %d × %d = %d sq m." % (L, H, wall),
        "%s = %d × %d = %d sq m." % (gap.capitalize(), wl, wh, hole),
        "To paint = %d − %d = %d sq m." % (wall, hole, paint),
        "Cost = %d × %d = ₹%d." % (paint, c, paint * c),
        "So painting costs %s." % ans,
    ]
    beats = [
        B("A wall is %d metres long and %d metres high, with a %s %s wide and %s high. Paint costs %d rupees a square metre." % (
            L, H, gap, metres(wl), metres(wh), c),
          W("q", "Wall %d m × %d m, %s %d m × %d m" % (L, H, gap, wl, wh), "given", True),
          W("q2", "Cost at ₹%d per sq m = ?" % c, label=True), rect(L, H, "m", "wall")),
        B("First the whole wall. Its area is length times height: %d times %d is %d square metres." % (L, H, wall),
          W("a0", "%d × %d = %d" % (L, H, wall)), NOTE("a0", "= %d" % wall, "whole wall")),
        B("Do we paint the %s?" % gap,
          ask=ASK(["No: take its area away", "Yes: paint it too", "No: take away its width"], 0,
                  "Paint goes on the wall, not on the %s, so its whole area comes off." % gap, rot=k)),
        B("The %s is %d times %d, which is %d square %s." % (gap, wl, wh, hole, "metre" if hole == 1 else "metres"),
          W("s1", "%d × %d = %d" % (wl, wh, hole))),
        B("To paint: %d minus %d is %d square metres." % (wall, hole, paint), W("s2", "%d − %d = %d" % (wall, hole, paint))),
        B("Each square metre costs %d rupees: %d times %d is %d." % (c, paint, c, paint * c),
          W("s3", "%d × %d = %d" % (paint, c, paint * c)), W("ans", "Cost = %s" % ans, "answer", True), MARK("ans", ans)),
        B("Check: the whole wall would cost %d times %d, which is %d. The %s saves %d times %d, which is %d. And %d minus %d is %d." % (
            wall, c, wall * c, gap, hole, c, hole * c, wall * c, hole * c, paint * c),
          W("c1", "%d × %d = %d" % (wall, c, wall * c)), W("c2", "%d − %d = %d" % (wall * c, hole * c, paint * c))),
        B("So for painting, find the wall's area and take away the parts that are not painted."),
    ]
    note = "Yes! %d − %d = %d sq m to paint, and %d × ₹%d = ₹%d." % (wall, hole, paint, paint, c, paint * c)
    return tpl, item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=("wall", L, H, wl, wh, tpl))


# ── M5. Cards cut from a sheet ───────────────────────────────────────────────

def m_cards(rng, k):
    tpl = "ab"[k % 2]
    a = rng.choice([4, 5, 6, 8, 10, 12])
    b = rng.choice([2, 3, 4, 5, 6, 8])
    retry_unless(a > b)
    na = rng.choice(range(3, 11))
    nb = rng.choice(range(2, 9))
    L, Bd = a * na, b * nb
    retry_unless(L > Bd and L <= 100)
    sheet, card = L * Bd, a * b
    cards = sheet // card
    need(cards == na * nb and sheet % card == 0, "cards two ways")
    c = rng.choice([2, 3, 4, 5])
    what = rng.choice(["chart paper", "coloured paper", "thick card"])
    q_story = "A rectangular sheet of %s is %d cm long and %d cm wide. Rectangular cards %d cm long and %d cm wide are cut from it, with the cards' lengths along the sheet's length." % (
        what, L, Bd, a, b)
    if tpl == "a":
        q = q_story + " How many cards can be cut, with nothing left over?"
        ans = "%d cards" % cards
        wrong = [
            ("%d cards" % (na + nb), "This adds the cards along the length and along the width. They make rows, so multiply.", "%d ÷ %d + %d ÷ %d" % (L, a, Bd, b)),
            ("%d cards" % (sheet // a), "This divides the sheet's area by the card's length only. Divide by the card's area.", "%d × %d ÷ %d" % (L, Bd, a)),
            ("%d cards" % (2 * (L + Bd) // (2 * (a + b))) if (2 * (L + Bd)) % (2 * (a + b)) == 0 else "%d cards" % (sheet // b),
             "This divides the perimeters. Cards cover area, so divide the areas." if (2 * (L + Bd)) % (2 * (a + b)) == 0 else
             "This divides the sheet's area by the card's width only. Divide by the card's area.",
             ("2 × (%d + %d) ÷ (2 × (%d + %d))" % (L, Bd, a, b)) if (2 * (L + Bd)) % (2 * (a + b)) == 0 else ("%d × %d ÷ %d" % (L, Bd, b))),
        ]
        last = "So %d cards can be cut." % cards
    else:
        q = q_story + " Each card is sold for ₹%d. How much money do all the cards bring?" % c
        ans = rs(cards * c)
        wrong = [
            (rs((na + nb) * c), "This adds the cards along the length and the width. They make rows, so multiply.", "(%d ÷ %d + %d ÷ %d) × %d" % (L, a, Bd, b, c)),
            (rs(sheet * c), "This sells each square centimetre. Each card is many square centimetres.", "%d × %d × %d" % (L, Bd, c)),
            (rs(sheet // a * c), "This divides by the card's length only, not by its area.", "%d × %d ÷ %d × %d" % (L, Bd, a, c)),
        ]
        last = "So the cards bring %s." % ans
    hints = [
        "Each card covers its own area of the sheet. Find both areas.",
        "The sheet is %d × %d sq cm and one card is %d × %d sq cm." % (L, Bd, a, b),
        "A similar one: a 30 cm by 20 cm sheet cut into 5 cm by 4 cm cards: 600 ÷ 20 = 30 cards.",
    ]
    steps = [
        "Sheet = %d × %d = %d sq cm." % (L, Bd, sheet),
        "One card = %d × %d = %d sq cm." % (a, b, card),
        "Cards = %d ÷ %d = %d." % (sheet, card, cards),
    ]
    if tpl == "b":
        steps.append("Money = %d × %d = ₹%d." % (cards, c, cards * c))
    steps.append(last)
    beats = [
        B("A sheet %d centimetres by %d centimetres is cut into cards %d centimetres by %d centimetres. %s" % (
            L, Bd, a, b, "How many cards?" if tpl == "a" else "Each card sells for %d rupees." % c),
          W("q", "Sheet %d cm × %d cm, cards %d cm × %d cm" % (L, Bd, a, b), "given", True),
          W("q2", "Number of cards = ?" if tpl == "a" else "Money at ₹%d a card = ?" % c, label=True),
          rect(L, Bd, "cm", "sheet")),
        area_beat(L, Bd, "sheet", "cm"),
        B("One card covers its own piece of the sheet. What do we divide the sheet's area by?",
          ask=ASK(["the card's area", "the card's length", "the card's perimeter"], 0, "Each card uses its length times its width of the sheet.", rot=k)),
        B("One card: %d times %d is %d square centimetres." % (a, b, card), W("s1", "%d × %d = %d" % (a, b, card)), NOTE("s1", "= %d" % card, "one card")),
        B("%d divided by %d is %d cards." % (sheet, card, cards), W("s2", "%d ÷ %d = %d" % (sheet, card, cards))),
    ]
    if tpl == "a":
        beats.append(B("So %d cards can be cut." % cards, W("ans", "Number of cards = %s" % ans, "answer", True), MARK("ans", ans)))
    else:
        beats.append(B("Each card brings %d rupees: %d times %d is %d." % (c, cards, c, cards * c),
                       W("s3", "%d × %d = %d" % (cards, c, cards * c)), W("ans", "Money = %s" % ans, "answer", True), MARK("ans", ans)))
    beats += [
        B("Check with rows: %d cards fit along the length and %d along the width. %d times %d is %d." % (na, nb, na, nb, cards),
          W("c1", "%d ÷ %d = %d" % (L, a, na)), W("c2", "%d ÷ %d = %d" % (Bd, b, nb)), W("c3", "%d × %d = %d" % (na, nb, cards))),
        B("So to see how many pieces fit, divide the big area by the area of one piece, when they fit exactly."),
    ]
    note = ("Yes! %d ÷ %d = %d cards: %d rows of %d." % (sheet, card, cards, nb, na)) if tpl == "a" else \
        ("Yes! %d cards, and %d × ₹%d = ₹%d." % (cards, cards, c, cards * c))
    return tpl, item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=("cards", L, Bd, a, b, tpl))


# ── M6. A square with the same perimeter as a rectangle ──────────────────────

def m_same_perimeter(rng, k):
    tpl = "ab"[k % 2]
    L = rng.choice(range(10, 41))
    Bd = rng.choice(range(4, 31))
    retry_unless(L > Bd and (L + Bd) % 2 == 0)
    u = rng.choice(["m", "cm"])
    P = 2 * (L + Bd)
    s = P // 4
    sq = s * s
    ra = L * Bd
    need(4 * s == P and s * 2 == L + Bd, "square side two ways")
    if tpl == "a":
        q = "A rectangle is %d %s long and %d %s wide. A square has the same perimeter as the rectangle. What is the area of the square?" % (L, u, Bd, u)
        ans = sqm(sq, u)
        wrong = [
            (sqm(ra, u), "This is the rectangle's area. Same perimeter does not mean same area.", "%d × %d" % (L, Bd)),
            (sqm((P // 2) ** 2, u), "This takes half the perimeter as the side. A square has four equal sides.", "(%d ÷ 2) × (%d ÷ 2)" % (P, P)),
            (sqm(((L + Bd) // 4) ** 2, u) if (L + Bd) % 4 == 0 else sqm(P * s, u),
             "This shares one length and one breadth by 4, but that is only half the perimeter." if (L + Bd) % 4 == 0 else
             "This multiplies the perimeter by the side. Area is side times side.",
             ("(%d + %d) ÷ 4 × ((%d + %d) ÷ 4)" % (L, Bd, L, Bd)) if (L + Bd) % 4 == 0 else ("%d × %d" % (P, s))),
            (sqm(4 * s, u), "This multiplies the side by 4. Area is side times side.", "4 × %d" % s),
        ]
        last = "So the square's area is %s." % ans
    else:
        q = "A rectangle is %d %s long and %d %s wide. A square has the same perimeter. How much more area does the square have than the rectangle?" % (L, u, Bd, u)
        ans = sqm(sq - ra, u)
        retry_unless(sq - ra > 0)
        wrong = [
            (sqm(sq, u), "This is the whole area of the square. The question asks how much more.", "%d × %d" % (s, s)),
            (sqm((L - Bd) ** 2, u), "This squares the whole gap between the sides. The square's side is halfway between them.", "(%d − %d) × (%d − %d)" % (L, Bd, L, Bd)),
            (sqm((P // 2) ** 2 - ra, u), "This takes half the perimeter as the square's side. A square has four equal sides.", "(%d ÷ 2) × (%d ÷ 2) − %d × %d" % (P, P, L, Bd)),
        ]
        last = "So the square has %s more." % ans
    hints = [
        "Same perimeter means the square uses the same length all the way round.",
        "The rectangle's perimeter is 2 × (%d + %d). A square shares that equally over four sides." % (L, Bd),
        "A similar one: a rectangle 7 cm by 3 cm has a perimeter of 20 cm, so the square's side is 5 cm and its area 25 sq cm.",
    ]
    steps = [
        "Perimeter = 2 × (%d + %d) = %d %s." % (L, Bd, P, u),
        "Side of the square = %d ÷ 4 = %d %s." % (P, s, u),
        "Area of the square = %d × %d = %d sq %s." % (s, s, sq, u),
    ]
    if tpl == "b":
        steps.append("Rectangle = %d × %d = %d, so the difference = %d − %d = %d sq %s." % (L, Bd, ra, sq, ra, sq - ra, u))
    steps.append(last)
    beats = [
        B("A rectangle is %d %s long and %d %s wide. A square goes round the same distance. %s" % (
            L, UNIT_WORD[u], Bd, UNIT_WORD[u], "What is the square's area?" if tpl == "a" else "How much more area does the square hold?"),
          W("q", "Rectangle %d %s × %d %s, square with the same perimeter" % (L, u, Bd, u), "given", True),
          W("q2", "Area of the square = ?" if tpl == "a" else "Extra area of the square = ?", label=True), rect(L, Bd, u, "rectangle")),
        B("First the rectangle's perimeter: 2 times, %d plus %d, is %d %s." % (L, Bd, P, UNIT_WORD[u]),
          W("a0", "2 × (%d + %d) = %d" % (L, Bd, P)), NOTE("a0", "= %d" % P, "all round")),
        B("The square goes round the same %d. How do we get its side?" % P,
          ask=ASK(["%d ÷ 4" % P, "%d ÷ 2" % P, "%d − 4" % P], 0, "A square has four equal sides, so share the perimeter by 4.", rot=k)),
        B("%d divided by 4 is %d. Its area is %d times %d, which is %d." % (P, s, s, s, sq),
          W("s1", "%d ÷ 4 = %d" % (P, s)), W("s2", "%d × %d = %d" % (s, s, sq))),
    ]
    if tpl == "a":
        beats.append(B("So the square's area is %d %s." % (sq, SQ_WORD[u]), W("ans", "Area of the square = %s" % ans, "answer", True), MARK("ans", ans)))
    else:
        beats += [
            B("The rectangle holds %d times %d, which is %d." % (L, Bd, ra), W("s3", "%d × %d = %d" % (L, Bd, ra))),
            B("The square holds %d minus %d, which is %d %s more." % (sq, ra, sq - ra, SQ_WORD[u]),
              W("s4", "%d − %d = %d" % (sq, ra, sq - ra)), W("ans", "Extra area = %s" % ans, "answer", True), MARK("ans", ans)),
        ]
    beats += [
        B("Check: 4 sides of %d make %d, the same perimeter." % (s, P), W("c1", "4 × %d = %d" % (s, P))),
        B("Same perimeter does not mean same area: for the same distance round, a square holds the most."),
    ]
    note = ("Yes! The side is %d ÷ 4 = %d %s, so the area is %d sq %s." % (P, s, u, sq, u)) if tpl == "a" else \
        ("Yes! %d − %d = %d sq %s more." % (sq, ra, sq - ra, u))
    return tpl, item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=("sameP", L, Bd, u, tpl))


# ── M7. A lawn with flower beds: the grass left ───────────────────────────────

def m_beds(rng, k):
    tpl = "ab"[k % 2]
    L = rng.choice(range(15, 41))
    Bd = rng.choice(range(10, 31))
    retry_unless(L > Bd)
    nb = rng.choice([2, 3, 4])
    if tpl == "a":
        s = rng.choice([2, 3, 4, 5])
        bed = s * s
        shape = "square flower beds, each of side %d m" % s
        bed_calc = "%d × %d" % (s, s)
        bl = bw = s
    else:
        bl = rng.choice([3, 4, 5, 6])
        bw = rng.choice([1, 2, 3])
        retry_unless(bl > bw)
        bed = bl * bw
        shape = "rectangular flower beds, each %d m long and %d m wide" % (bl, bw)
        bed_calc = "%d × %d" % (bl, bw)
    retry_unless(nb * bed < L * Bd // 3)
    lawn = L * Bd
    beds = nb * bed
    grass = lawn - beds
    need(grass + beds == lawn and beds == nb * bl * bw, "grass two ways")
    place = rng.choice(["park", "school garden", "temple garden"])
    q = "A rectangular %s is %d m long and %d m wide. It has %d %s. The rest is grass. What is the area of the grass?" % (place, L, Bd, nb, shape)
    ans = sqm(grass)
    wrong = [
        (sqm(lawn - bed), "This takes away only one bed. There are %d of them." % nb, "%d × %d − %s" % (L, Bd, bed_calc)),
        (sqm(lawn - nb * (bl + bw)), "This takes away the beds' sides added, not their areas.", "%d × %d − %d × (%d + %d)" % (L, Bd, nb, bl, bw)),
        (sqm(lawn), "This is the whole %s. The beds are not grass." % place, "%d × %d" % (L, Bd)),
        (sqm(lawn + beds), "This adds the beds instead of taking them away.", "%d × %d + %d × %s" % (L, Bd, nb, bed_calc)),
    ]
    hints = [
        "The grass is the whole %s take away the flower beds." % place,
        "Find one bed's area, then multiply by %d for all the beds." % nb,
        "A similar one: a 10 m by 8 m garden with 2 beds of 2 m by 2 m has 80 − 8 = 72 sq m of grass.",
    ]
    steps = [
        "Whole %s = %d × %d = %d sq m." % (place, L, Bd, lawn),
        "One bed = %d × %d = %d sq m, so %d beds = %d × %d = %d sq m." % (bl, bw, bed, nb, nb, bed, beds),
        "Grass = %d − %d = %d sq m." % (lawn, beds, grass),
        "So the grass covers %s." % ans,
    ]
    beats = [
        B("A %s is %d metres long and %d metres wide, with %d flower beds in it. The rest is grass." % (place, L, Bd, nb),
          W("q", "%s %d m × %d m, %d beds of %d m × %d m" % (place.capitalize(), L, Bd, nb, bl, bw), "given", True),
          W("q2", "Area of the grass = ?", label=True), rect(L, Bd, "m", place)),
        area_beat(L, Bd, "whole %s" % place, note="whole %s" % place),
        B("One bed is %d by %d. What is its area?" % (bl, bw),
          ask=ASK(["%d sq m" % bed, "%d sq m" % (bl + bw), "%d sq m" % (2 * (bl + bw))], 0, "A bed's area is its length times its width.", rot=k)),
        B("%d times %d is %d. There are %d beds: %d times %d is %d square metres." % (bl, bw, bed, nb, nb, bed, beds),
          W("s1", "%d × %d = %d" % (bl, bw, bed)), W("s2", "%d × %d = %d" % (nb, bed, beds))),
        B("The grass is the rest: %d minus %d is %d." % (lawn, beds, grass),
          W("s3", "%d − %d = %d" % (lawn, beds, grass)), W("ans", "Area of the grass = %s" % ans, "answer", True), MARK("ans", ans)),
        B("Check: grass and beds together, %d plus %d, make %d, the whole %s." % (grass, beds, lawn, place),
          W("c1", "%d + %d = %d" % (grass, beds, lawn))),
        B("So for what is left, find the whole, then take away every piece that is not part of it."),
    ]
    note = "Yes! The beds take %d sq m, so %d − %d = %d sq m of grass." % (beds, lawn, beds, grass)
    return tpl, item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=("beds", L, Bd, nb, bl, bw))


# ── M8. A square from its area, by a near square (squareTrial route) ──────────

def m_square_trial(rng, k):
    tpl = "ab"[k % 2]
    s = rng.choice([x for x in range(11, 50) if x % 10 != 0])
    near = s // 10 * 10
    A = s * s
    P = 4 * s
    need(s * s == A and P // 4 == s and near * near < A, "square side two ways")
    c = rng.choice([10, 12, 15, 20, 25, 30, 40])
    what = rng.choice(["square field", "square plot", "square garden", "square park"])
    if tpl == "a":
        q = "The area of a %s is %d sq m. What is its perimeter?" % (what, A)
        ans = ln(P)
        wrong = [
            (ln(A // 4) if A % 4 == 0 else ln(2 * s), "This divides the area by 4. First find the side: the number that times itself makes the area." if A % 4 == 0 else
             "This counts only two sides. A square has four.", ("%d ÷ 4" % A) if A % 4 == 0 else ("2 × %d" % s)),
            (ln(s), "This is one side. The perimeter goes round all four.", "%d" % s),
            (ln(2 * s), "This counts only two sides. A square has four.", "2 × %d" % s),
            (ln(4 * near), "This uses %d as the side, but %d × %d is not the area." % (near, near, near), "4 × %d" % near),
        ]
        last = "So the perimeter is %s." % ans
    else:
        q = "The area of a %s is %d sq m. What is the cost of fencing it all round at ₹%d per metre?" % (what, A, c)
        ans = rs(P * c)
        wrong = [
            (rs(s * c), "This fences one side only. The fence goes round all four.", "%d × %d" % (s, c)),
            (rs(2 * s * c), "This fences only two sides.", "2 × %d × %d" % (s, c)),
            (rs(4 * near * c), "This uses %d as the side, but %d × %d is not the area." % (near, near, near), "4 × %d × %d" % (near, c)),
        ]
        last = "So fencing costs %s." % ans
    hints = [
        "The perimeter needs the side. The side times itself makes the area.",
        "%d × %d = %d is a little less than %d, so the side is a bit more than %d." % (near, near, near * near, A, near),
        "A similar one: a square of 625 sq m. 20 × 20 = 400 is too small, and 25 × 25 = 625, so the side is 25 m and the perimeter 100 m.",
    ]
    steps = [
        "%d × %d = %d, too small, so try a bit more." % (near, near, near * near),
        "%d × %d = %d, so the side is %d m." % (s, s, A, s),
        "Perimeter = 4 × %d = %d m." % (s, P),
    ]
    if tpl == "b":
        steps.append("Cost = %d × %d = ₹%d." % (P, c, P * c))
    steps.append(last)
    beats = [
        B("A square has an area of %d square metres. %s" % (A, "We want its perimeter." if tpl == "a" else "We want the cost of fencing it, so first its perimeter."),
          W("q", "Square, area %d sq m. Perimeter = ?" % A, "given", True)),
        B("The perimeter needs the side. The area of a square is side times side, so we want a number that times itself makes %d." % A,
          W("l1", "side × side = %d" % A, label=True)),
        B("Let us get close first. %d times %d is %d. So what can we say about the side?" % (near, near, near * near),
          W("s1", "%d × %d = %d" % (near, near, near * near)),
          ask=ASK(["it is more than %d" % near, "it is less than %d" % near, "it is exactly %d" % near], 0,
                  "%d is smaller than %d, so the side must be a bit longer than %d." % (near * near, A, near), rot=k)),
        B("Try %d: %d times %d is %d. That is the area, so the side is %d metres." % (s, s, s, A, s), W("s2", "%d × %d = %d" % (s, s, A))),
        B("A square has 4 equal sides: 4 times %d is %d metres." % (s, P), W("s3", "4 × %d = %d" % (s, P))),
    ]
    if tpl == "a":
        beats.append(B("So the perimeter is %d metres." % P, W("ans", "Perimeter = %s" % ans, "answer", True), MARK("ans", ans)))
    else:
        beats.append(B("Each metre of fence costs %d rupees: %d times %d is %d." % (c, P, c, P * c),
                       W("s4", "%d × %d = %d" % (P, c, P * c)), W("ans", "Cost = %s" % ans, "answer", True), MARK("ans", ans)))
    beats += [
        B("Check by going back: %d divided by 4 is %d, and %d times %d is %d, the area we were given." % (P, s, s, s, A), W("c1", "%d ÷ 4 = %d" % (P, s))),
        B("So the area tells you the side, and 4 times the side is the perimeter."),
    ]
    note = ("Yes! %d × %d = %d, so the side is %d m and the perimeter 4 × %d = %d m." % (s, s, A, s, s, P)) if tpl == "a" else \
        ("Yes! The side is %d m, the fence %d m, and %d × ₹%d = ₹%d." % (s, P, P, c, P * c))
    return tpl, item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=("sqt", s, tpl))


# ── H1. A path with two different widths ─────────────────────────────────────

def h_two_widths(rng, k):
    tpl = "ab"[k % 2]
    L = rng.choice(range(15, 41))
    Bd = rng.choice(range(8, 26))
    retry_unless(L > Bd)
    a = rng.choice([1, 2, 3])   # width along each long side
    b = rng.choice([1, 2, 3, 4])  # width along each short side
    retry_unless(a != b)
    c = rng.choice([10, 12, 15, 20, 25, 30])
    OL, OB = L + 2 * b, Bd + 2 * a
    lawn, outer = L * Bd, OL * OB
    path = outer - lawn
    need(path == 2 * a * OL + 2 * b * Bd, "path by strips")
    place = rng.choice(["lawn", "garden", "swimming pool"])
    swapped = (L + 2 * a) * (Bd + 2 * b) - lawn
    strips = 2 * a * L + 2 * b * Bd
    once = (L + b) * (Bd + a) - lawn
    q_story = ("A rectangular %s is %d m long and %d m wide. A path runs all round it on the outside: it is %d m wide along each long side "
               "and %d m wide along each short side." % (place, L, Bd, a, b))
    if tpl == "a":
        q = q_story + " What is the area of the path?"
        ans = sqm(path)
        wrong = [
            (sqm(swapped), "This adds each width to the other pair of sides. The path along the long sides makes the breadth bigger.",
             "(%d + 2 × %d) × (%d + 2 × %d) − %d × %d" % (L, a, Bd, b, L, Bd)),
            (sqm(strips), "This adds the four strips but leaves out the four corner pieces.", "2 × %d × %d + 2 × %d × %d" % (a, L, b, Bd)),
            (sqm(once), "This adds each width only once. The path is on both sides.", "(%d + %d) × (%d + %d) − %d × %d" % (L, b, Bd, a, L, Bd)),
            (sqm(outer), "This is the %s and the path together. Take the %s away." % (place, place), "(%d + 2 × %d) × (%d + 2 × %d)" % (L, b, Bd, a)),
        ]
        last = "So the path has an area of %s." % ans
    else:
        q = q_story + " What is the cost of paving the path at ₹%d per square metre?" % c
        ans = rs(path * c)
        wrong = [
            (rs(swapped * c), "This adds each width to the other pair of sides. The path along the long sides makes the breadth bigger.",
             "((%d + 2 × %d) × (%d + 2 × %d) − %d × %d) × %d" % (L, a, Bd, b, L, Bd, c)),
            (rs(strips * c), "This leaves out the four corner pieces of the path.", "(2 × %d × %d + 2 × %d × %d) × %d" % (a, L, b, Bd, c)),
            (rs(once * c), "This adds each width only once. The path is on both sides.", "((%d + %d) × (%d + %d) − %d × %d) × %d" % (L, b, Bd, a, L, Bd, c)),
        ]
        last = "So paving costs %s." % ans
    retry_unless(len({path, swapped, strips, once, outer}) == 5)
    hints = [
        "Draw the %s with a bigger rectangle round it. The path along the short sides makes the length longer." % place,
        "The outer length is %d + %d + %d m and the outer breadth is %d + %d + %d m." % (L, b, b, Bd, a, a),
        "A similar one: a 10 m by 6 m lawn with a path 1 m wide along the long sides and 2 m along the short sides makes a 14 m by 8 m rectangle: 112 − 60 = 52 sq m.",
    ]
    steps = [
        "%s = %d × %d = %d sq m." % (place.capitalize(), L, Bd, lawn),
        "Outer length = %d + %d + %d = %d m, outer breadth = %d + %d + %d = %d m, so the outer area = %d × %d = %d sq m." % (L, b, b, OL, Bd, a, a, OB, OL, OB, outer),
        "Path = %d − %d = %d sq m." % (outer, lawn, path),
    ]
    if tpl == "b":
        steps.append("Cost = %d × %d = ₹%d." % (path, c, path * c))
    steps.append(last)
    beats = [
        B("A %s is %d metres long and %d metres wide. A path goes round the outside, %s wide along the long sides and %s wide along the short sides." % (
            place, L, Bd, metres(a), metres(b)),
          W("q", "%s %d m × %d m" % (place.capitalize(), L, Bd), "given", True),
          W("q1", "Path outside: %d m on long sides, %d m on short sides" % (a, b), "given", True),
          W("q2", "Area of the path = ?" if tpl == "a" else "Cost at ₹%d per sq m = ?" % c, label=True),
          rect(L, Bd, "m", place)),
        area_beat(L, Bd, place),
        B("The strips along the short sides stick out at the two ends. Which side of the big rectangle do they make longer?",
          ask=ASK(["the length", "the breadth", "neither"], 0, "The short sides are the ends, so a path there adds to the length, once at each end.", rot=k)),
        B("So the outer length is %d plus %d plus %d, which is %d, and the outer breadth is %d plus %d plus %d, which is %d." % (L, b, b, OL, Bd, a, a, OB),
          W("s1", "%d + %d + %d = %d" % (L, b, b, OL)), W("s2", "%d + %d + %d = %d" % (Bd, a, a, OB))),
        B("Path and %s together: %d times %d is %d square metres." % (place, OL, OB, outer), W("s3", "%d × %d = %d" % (OL, OB, outer))),
        B("The path is the big rectangle take away the %s: %d minus %d is %d." % (place, outer, lawn, path), W("s4", "%d − %d = %d" % (outer, lawn, path))),
    ]
    if tpl == "a":
        beats.append(B("So the path has an area of %d square metres." % path, W("ans", "Area of the path = %s" % ans, "answer", True), MARK("ans", ans)))
    else:
        beats.append(B("Each square metre costs %d rupees: %d times %d is %d." % (c, path, c, path * c),
                       W("s5", "%d × %d = %d" % (path, c, path * c)), W("ans", "Cost = %s" % ans, "answer", True), MARK("ans", ans)))
    beats += [
        B("Check with strips: the long strips run the whole outer length, 2 times %d times %d is %d; the end strips, 2 times %d times %d is %d. Together %d." % (
            a, OL, 2 * a * OL, b, Bd, 2 * b * Bd, path),
          W("c1", "2 × %d × %d = %d" % (a, OL, 2 * a * OL)), W("c2", "2 × %d × %d = %d" % (b, Bd, 2 * b * Bd)),
          W("c3", "%d + %d = %d" % (2 * a * OL, 2 * b * Bd, path))),
        B("So with two widths, be careful which side each one makes longer, and add each one twice."),
    ]
    note = ("Yes! The outer rectangle is %d m by %d m, so the path is %d − %d = %d sq m." % (OL, OB, outer, lawn, path)) if tpl == "a" else \
        ("Yes! The path is %d sq m, and %d × ₹%d = ₹%d." % (path, path, c, path * c))
    return tpl, item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=("two-w", L, Bd, a, b, tpl))


# ── H2. The change in area when the sides change ─────────────────────────────

def h_change(rng, k):
    tpl = "ab"[k % 2]
    L = rng.choice(range(12, 41))
    Bd = rng.choice(range(6, 26))
    retry_unless(L > Bd)
    x = rng.choice(range(2, 9))
    y = rng.choice(range(1, 6))
    if tpl == "a":
        nL, nB = L + x, Bd - y
        change = "its length is increased by %d m and its breadth is decreased by %d m" % (x, y)
    else:
        nL, nB = L - x, Bd + y
        change = "its length is decreased by %d m and its breadth is increased by %d m" % (x, y)
    retry_unless(nB > 0 and nL > 0 and nL != nB)
    old, new = L * Bd, nL * nB
    diff = new - old
    retry_unless(diff != 0)
    more = diff > 0
    need(new - old == (nL * nB - L * Bd), "change two ways")
    # Second way: new area = old + (the change in length) × breadth + new length × (the change in breadth).
    need(new == old + (nL - L) * Bd + nL * (nB - Bd), "change by strips")
    place = rng.choice(["rectangular plot", "rectangular garden", "rectangular courtyard"])
    q = "A %s is %d m long and %d m wide. Then %s. What happens to its area?" % (place, L, Bd, change)
    word = "more" if more else "less"
    ans = "%s %s" % (sqm(abs(diff)), word)
    other = "less" if more else "more"
    lsign = "+" if tpl == "a" else "−"
    bsign = "−" if tpl == "a" else "+"
    net = (x - y) if tpl == "a" else (y - x)
    retry_unless(abs(diff) != x * y and abs(diff) != abs(net) and net != 0)
    wrong = [
        ("%s %s" % (sqm(abs(diff)), other), "This finds the size of the change but turns it the other way round. Compare the new area with the old one.",
         "(%d %s %d) × (%d %s %d) − %d × %d" % (L, lsign, x, Bd, bsign, y, L, Bd) if more else "%d × %d − (%d %s %d) × (%d %s %d)" % (L, Bd, L, lsign, x, Bd, bsign, y)),
        ("%s %s" % (sqm(x * y), word), "This multiplies the two changes. Work out the new area in full and compare.", "%d × %d" % (x, y)),
        ("%s %s" % (sqm(abs(net)), "more" if net > 0 else "less"), "This only compares the changes in the sides. Area changes by whole strips, much more than that.",
         "%d − %d" % (max(x, y), min(x, y))),
    ]
    hints = [
        "Find the old area and the new area, then compare them.",
        "The new rectangle is (%d %s %d) m by (%d %s %d) m." % (L, lsign, x, Bd, bsign, y),
        "A similar one: 10 m by 6 m is 60 sq m. With the length 2 m more and the breadth 1 m less it is 12 m by 5 m, 60 sq m: no change.",
    ]
    steps = [
        "Old area = %d × %d = %d sq m." % (L, Bd, old),
        "New sides: %d %s %d = %d m and %d %s %d = %d m." % (L, lsign, x, nL, Bd, bsign, y, nB),
        "New area = %d × %d = %d sq m." % (nL, nB, new),
        ("Change = %d − %d = %d sq m more." % (new, old, diff)) if more else ("Change = %d − %d = %d sq m less." % (old, new, -diff)),
        "So the area is %s." % ans,
    ]
    beats = [
        B("A %s is %d metres long and %d metres wide. Then its length %s by %s and its breadth %s by %s. What happens to the area?" % (
            place, L, Bd, "grows" if tpl == "a" else "shrinks", metres(x), "shrinks" if tpl == "a" else "grows", metres(y)),
          W("q", "%d m × %d m; length %s %d m, breadth %s %d m" % (L, Bd, lsign, x, bsign, y), "given", True),
          W("q2", "Change in area = ?", label=True), rect(L, Bd, "m", "old " + place.split()[-1])),
        area_beat(L, Bd, "old %s" % place.split()[-1], note="old area"),
        B("Now the new sides: %d %s %d is %d, and %d %s %d is %d." % (
            L, "plus" if tpl == "a" else "minus", x, nL, Bd, "minus" if tpl == "a" else "plus", y, nB),
          W("s1", "%d %s %d = %d" % (L, lsign, x, nL)), W("s2", "%d %s %d = %d" % (Bd, bsign, y, nB))),
        B("Can we just multiply the two changes, %d and %d, to get the change in area?" % (x, y),
          ask=ASK(["No: work out the new area", "Yes: multiply them", "Yes: subtract them"], 0,
                  "The changes touch whole strips of the plot, so work out the new area in full.", rot=k)),
        B("New area: %d times %d is %d square metres." % (nL, nB, new), W("s3", "%d × %d = %d" % (nL, nB, new))),
    ]
    if more:
        beats.append(B("%d is more than %d: %d minus %d is %d." % (new, old, new, old, diff),
                       W("s4", "%d − %d = %d" % (new, old, diff)), W("ans", "Area grows by %s" % sqm(diff), "answer", True), MARK("ans", sqm(diff))))
    else:
        beats.append(B("%d is less than %d: %d minus %d is %d." % (new, old, old, new, -diff),
                       W("s4", "%d − %d = %d" % (old, new, -diff)), W("ans", "Area shrinks by %s" % sqm(-diff), "answer", True), MARK("ans", sqm(-diff))))
    beats += [
        B("So the area is %d square metres %s than before." % (abs(diff), word)),
        B("When both sides change, never guess from the changes: work out the new area and compare."),
    ]
    note = "Yes! The new plot is %d × %d = %d sq m against %d sq m before: %d sq m %s." % (nL, nB, new, old, abs(diff), word)
    return tpl, item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=("chg", L, Bd, x, y, tpl))


# ── H3. A rectangle with the same area as a square: its perimeter ─────────────

def h_same_area(rng, k):
    tpl = "ab"[k % 2]
    s = rng.choice(range(6, 31))
    A = s * s
    divs = [d for d in range(s + 1, 2 * s + s) if A % d == 0 and A // d >= 2]
    retry_unless(divs)
    L = rng.choice(divs)
    Bd = A // L
    P = 2 * (L + Bd)
    need(L * Bd == s * s and Bd < s < L, "same area two ways")
    u = rng.choice(["m", "cm"])
    c = rng.choice([8, 10, 12, 15, 20, 25])
    sqP = 4 * s
    if tpl == "a":
        q = "A square has a side of %d %s. A rectangle has the same area as the square, and its length is %d %s. What is the perimeter of the rectangle?" % (s, u, L, u)
        ans = ln(P, u)
        wrong = [
            (ln(sqP, u), "This is the square's perimeter. Same area does not mean same perimeter.", "4 × %d" % s),
            (ln(L + Bd, u), "This adds one length and one breadth. Going round there are two of each.", "%d + %d ÷ %d" % (L, A, L)),
            (ln(2 * (L + s), u), "This uses the square's side as the breadth. Find the breadth from the area.", "2 × (%d + %d)" % (L, s)),
            (ln(Bd, u), "This is the breadth. The question asks for the distance all round.", "%d ÷ %d" % (A, L)),
        ]
        last = "So the perimeter is %s." % ans
    else:
        q = ("A square garden has a side of %d m. A rectangular garden has the same area, and its length is %d m. "
             "What is the cost of fencing the rectangular garden at ₹%d per metre?" % (s, L, c))
        u = "m"
        ans = rs(P * c)
        wrong = [
            (rs(sqP * c), "This fences the square garden. Same area does not mean same perimeter.", "4 × %d × %d" % (s, c)),
            (rs((L + Bd) * c), "This fences only one length and one breadth.", "(%d + %d ÷ %d) × %d" % (L, A, L, c)),
            (rs(2 * (L + s) * c), "This uses the square's side as the breadth. Find the breadth from the area.", "2 × (%d + %d) × %d" % (L, s, c)),
        ]
        last = "So fencing costs %s." % ans
    hints = [
        "Find the square's area first: the rectangle has the same area.",
        "The rectangle's breadth is the area divided by its length, %d." % L,
        "A similar one: a square of side 6 m has an area of 36 sq m. A rectangle 9 m long with that area is 4 m wide, so its perimeter is 26 m.",
    ]
    steps = [
        "Area of the square = %d × %d = %d sq %s." % (s, s, A, u),
        "Breadth of the rectangle = %d ÷ %d = %d %s." % (A, L, Bd, u),
        "Perimeter = 2 × (%d + %d) = %d %s." % (L, Bd, P, u),
    ]
    if tpl == "b":
        steps.append("Cost = %d × %d = ₹%d." % (P, c, P * c))
    steps.append(last)
    beats = [
        B("A square has sides of %d %s. A rectangle holds the same amount of space, and it is %d %s long." % (s, UNIT_WORD[u], L, UNIT_WORD[u]),
          W("q", "Square of side %d %s" % (s, u), "given", True),
          W("q1", "Rectangle: same area, length %d %s" % (L, u), "given", True),
          W("q2", "Perimeter of the rectangle = ?" if tpl == "a" else "Cost of fencing at ₹%d per m = ?" % c, label=True),
          rect(s, s, u, "square")),
        B("First the square. Its area is side times side: %d times %d is %d %s." % (s, s, A, SQ_WORD[u]),
          W("a0", "%d × %d = %d" % (s, s, A)), NOTE("a0", "= %d" % A, "both shapes")),
        B("The rectangle has the same area and is %d long. How do we get its breadth?" % L,
          ask=ASK(["%d ÷ %d" % (A, L), "%d − %d" % (A, L), "%d × %d" % (A, L)], 0, "Length times breadth is the area, so the breadth is the area divided by the length.", rot=k)),
        B("%d divided by %d is %d. The rectangle is %d by %d." % (A, L, Bd, L, Bd), W("s1", "%d ÷ %d = %d" % (A, L, Bd))),
        B("Its perimeter: 2 times, %d plus %d, is %d %s." % (L, Bd, P, UNIT_WORD[u]), W("s2", "2 × (%d + %d) = %d" % (L, Bd, P))),
    ]
    if tpl == "a":
        beats.append(B("So the rectangle's perimeter is %d %s." % (P, UNIT_WORD[u]), W("ans", "Perimeter = %s" % ans, "answer", True), MARK("ans", ans)))
    else:
        beats.append(B("Each metre of fence costs %d rupees: %d times %d is %d." % (c, P, c, P * c),
                       W("s3", "%d × %d = %d" % (P, c, P * c)), W("ans", "Cost = %s" % ans, "answer", True), MARK("ans", ans)))
    beats += [
        B("Check: %d times %d is %d, the same area as the square. But the square's perimeter is only 4 times %d, which is %d." % (L, Bd, A, s, sqP),
          W("c1", "%d × %d = %d" % (L, Bd, A)), W("c2", "4 × %d = %d" % (s, sqP))),
        B("Same area does not mean same perimeter: a long thin shape needs more fence."),
    ]
    note = ("Yes! The breadth is %d ÷ %d = %d %s, so the perimeter is 2 × (%d + %d) = %d %s." % (A, L, Bd, u, L, Bd, P, u)) if tpl == "a" else \
        ("Yes! The rectangle is %d m by %d m, its perimeter %d m, and %d × ₹%d = ₹%d." % (L, Bd, P, P, c, P * c))
    return tpl, item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=("sameA", s, L, tpl))


# ── H4. The four walls of a room ─────────────────────────────────────────────

def h_four_walls(rng, k):
    tpl = "ab"[k % 2]
    L = rng.choice(range(5, 13))
    Bd = rng.choice(range(4, 11))
    retry_unless(L > Bd)
    H = rng.choice([3, 4])
    dw, dh = 1, 2
    ww, wh = rng.choice([(2, 1), (1, 1), (2, 2)])
    c = rng.choice([10, 12, 15, 20, 25, 30])
    per = 2 * (L + Bd)
    walls = per * H
    holes = dw * dh + (ww * wh if tpl == "b" else 0)
    paint = walls - holes
    need(walls == 2 * L * H + 2 * Bd * H and paint + holes == walls, "walls two ways")
    name, he, his, him = person(rng)
    gaps = "a door 1 m wide and 2 m high" + ("" if tpl == "a" else " and a window %d m wide and %d m high" % (ww, wh))
    q = ("A room is %d m long, %d m wide and %d m high. It has %s. %s wants to paint the four walls at ₹%d per square metre. "
         "What will it cost?" % (L, Bd, H, gaps, name, c))
    ans = rs(paint * c)
    hole_calc = "1 × 2" if tpl == "a" else "(1 × 2 + %d × %d)" % (ww, wh)
    wrong = [
        (rs((L * Bd - holes) * c), "This paints the floor, not the walls. The walls stand all round the edge of the floor.",
         "(%d × %d − %s) × %d" % (L, Bd, hole_calc, c)),
        (rs(((L + Bd) * H - holes) * c), "This paints only two walls. A room has four: two long and two short.", "((%d + %d) × %d − %s) × %d" % (L, Bd, H, hole_calc, c)),
        (rs(walls * c), ("This paints the door too. Take it away first.") if tpl == "a" else "This paints the door and the window too. Take them away first.", "2 × (%d + %d) × %d × %d" % (L, Bd, H, c)),
        (rs((per * H + holes) * c), "This adds the door%s instead of taking it away." % ("" if tpl == "a" else " and the window"),
         "(2 × (%d + %d) × %d + %s) × %d" % (L, Bd, H, hole_calc, c)),
    ]
    hints = [
        "Open the four walls out flat: they make one long strip as long as the distance round the floor.",
        "That strip is 2 × (%d + %d) m long and %d m high. Then take away what is not painted." % (L, Bd, H),
        "A similar one: a room 5 m by 4 m and 3 m high has walls 18 m long in all, so 18 × 3 = 54 sq m of wall before taking away the door.",
    ]
    steps = [
        "Distance round the floor = 2 × (%d + %d) = %d m." % (L, Bd, per),
        "Four walls = %d × %d = %d sq m." % (per, H, walls),
        ("Door = 1 × 2 = 2 sq m, so to paint = %d − 2 = %d sq m." % (walls, paint)) if tpl == "a" else
        ("Door and window = 1 × 2 + %d × %d = %d sq m, so to paint = %d − %d = %d sq m." % (ww, wh, holes, walls, holes, paint)),
        "Cost = %d × %d = ₹%d." % (paint, c, paint * c),
        "So painting costs %s." % ans,
    ]
    beats = [
        B("A room is %d metres long, %d metres wide and %d metres high. We paint its four walls, but not the door%s." % (
            L, Bd, H, "" if tpl == "a" else " or the window"),
          W("q", "Room %d m × %d m, %d m high; door 1 m × 2 m%s" % (L, Bd, H, "" if tpl == "a" else "; window %d m × %d m" % (ww, wh)), "given", True),
          W("q2", "Cost at ₹%d per sq m = ?" % c, label=True), rect(L, Bd, "m", "floor")),
        B("The walls stand all round the edge of the floor. First the distance round the floor, its perimeter: 2 times, %d plus %d, is %d metres." % (L, Bd, per),
          W("a0", "2 × (%d + %d) = %d" % (L, Bd, per)), NOTE("a0", "= %d" % per, "all round")),
        B("Open the four walls out flat. They make one long strip. How long and how high is it?",
          ask=ASK(["%d m long, %d m high" % (per, H), "%d m long, %d m high" % (L + Bd, H), "%d m long, %d m high" % (L, Bd)], 0,
                  "The strip goes all round the room, so it is as long as the perimeter and as high as the room.", rot=k)),
        B("That strip: %d times %d is %d square metres of wall." % (per, H, walls), W("s1", "%d × %d = %d" % (per, H, walls))),
    ]
    if tpl == "a":
        beats.append(B("Take away the door, 1 times 2, which is 2: %d minus 2 is %d." % (walls, paint),
                       W("s2", "1 × 2 = 2"), W("s3", "%d − 2 = %d" % (walls, paint))))
    else:
        beats.append(B("Take away the door and the window: 1 times 2 plus %d times %d is %d, and %d minus %d is %d." % (ww, wh, holes, walls, holes, paint),
                       W("s2", "1 × 2 + %d × %d = %d" % (ww, wh, holes)), W("s3", "%d − %d = %d" % (walls, holes, paint))))
    beats += [
        B("Each square metre costs %d rupees: %d times %d is %d." % (c, paint, c, paint * c),
          W("s4", "%d × %d = %d" % (paint, c, paint * c)), W("ans", "Cost = %s" % ans, "answer", True), MARK("ans", ans)),
        B("Check wall by wall: two long walls, 2 times %d times %d, and two short walls, 2 times %d times %d, make %d." % (L, H, Bd, H, walls),
          W("c1", "2 × %d × %d + 2 × %d × %d = %d" % (L, H, Bd, H, walls))),
        B("So for four walls: the distance round the floor times the height, then take away doors and windows."),
    ]
    note = "Yes! The walls are %d × %d = %d sq m, less %d for the gaps, so %d sq m at ₹%d is ₹%d." % (per, H, walls, holes, paint, c, paint * c)
    return tpl, item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=("walls", L, Bd, H, ww, wh, tpl))


# ── H5. Sides in a ratio, from the perimeter ─────────────────────────────────

def h_ratio(rng, k):
    tpl = "ab"[k % 2]
    p, r = rng.choice([(3, 2), (4, 3), (5, 3), (5, 2), (7, 4), (5, 4), (7, 3)])
    unit = rng.choice(range(2, 9))
    L, Bd = p * unit, r * unit
    P = 2 * (L + Bd)
    A = L * Bd
    parts = 2 * (p + r)
    need(P // parts == unit and P % parts == 0 and L * r == Bd * p, "ratio two ways")
    c = rng.choice([10, 15, 20, 25, 30, 40])
    what = rng.choice(["rectangular field", "rectangular park", "rectangular plot"])
    if tpl == "a":
        q = "The length and breadth of a %s are in the ratio %d : %d, and its perimeter is %d m. What is its area?" % (what, p, r, P)
        ans = sqm(A)
        half_u = P // (p + r)
        wrong = [
            (sqm(p * half_u * r * half_u), "This shares the whole perimeter into %d + %d parts. Going round there are two lengths and two breadths." % (p, r),
             "%d × (%d ÷ (%d + %d)) × %d × (%d ÷ (%d + %d))" % (p, P, p, r, r, P, p, r)),
            (sqm(p * r), "This multiplies the ratio numbers. Find how many metres one part is first.", "%d × %d" % (p, r)),
            (sqm(L * L), "This uses the length twice. Area is length times breadth.", "%d × %d" % (L, L)),
            (sqm(P * unit), "This multiplies the perimeter by one part.", "%d × %d" % (P, unit)),
        ]
        last = "So the area is %s." % ans
    else:
        q = "The length and breadth of a %s are in the ratio %d : %d, and its perimeter is %d m. What is the cost of levelling it at ₹%d per square metre?" % (what, p, r, P, c)
        ans = rs(A * c)
        half_u = P // (p + r)
        wrong = [
            (rs(p * half_u * r * half_u * c), "This shares the whole perimeter into %d + %d parts. Going round there are two lengths and two breadths." % (p, r),
             "%d × (%d ÷ (%d + %d)) × %d × (%d ÷ (%d + %d)) × %d" % (p, P, p, r, r, P, p, r, c)),
            (rs(P * c), "This pays for the perimeter. Levelling covers the whole area.", "%d × %d" % (P, c)),
            (rs(L * L * c), "This uses the length twice. Area is length times breadth.", "%d × %d × %d" % (L, L, c)),
        ]
        last = "So levelling costs %s." % ans
    retry_unless(P % (p + r) == 0)
    hints = [
        "Call one part of the ratio 1 part. The length is %d parts and the breadth %d parts." % (p, r),
        "Going round is two lengths and two breadths: 2 × (%d + %d) parts make %d m." % (p, r, P),
        "A similar one: ratio 3 : 1 and perimeter 40 m. Going round is 8 parts, so 1 part is 5 m: 15 m by 5 m, area 75 sq m.",
    ]
    steps = [
        "Parts round the rectangle = 2 × (%d + %d) = %d." % (p, r, parts),
        "One part = %d ÷ %d = %d m, so the sides are %d × %d = %d m and %d × %d = %d m." % (P, parts, unit, p, unit, L, r, unit, Bd),
        "Area = %d × %d = %d sq m." % (L, Bd, A),
    ]
    if tpl == "b":
        steps.append("Cost = %d × %d = ₹%d." % (A, c, A * c))
    steps.append(last)
    beats = [
        B("A rectangle's length and breadth are in the ratio %d to %d, and its perimeter is %d metres." % (p, r, P),
          W("q", "Length : breadth = %d : %d, perimeter %d m" % (p, r, P), "given", True),
          W("q2", "Area = ?" if tpl == "a" else "Cost at ₹%d per sq m = ?" % c, label=True)),
        B("Call one part of the ratio 1 part. Then the length is %d parts and the breadth is %d parts." % (p, r),
          W("l1", "length = %d parts, breadth = %d parts" % (p, r), label=True)),
        B("Going round the rectangle, how many parts do we pass?",
          ask=ASK(["%d parts" % parts, "%d parts" % (p + r), "%d parts" % (p * r)], 0,
                  "Going round we pass two lengths and two breadths: 2 times, %d plus %d." % (p, r), rot=k)),
        B("2 times, %d plus %d, is %d parts. They make %d metres, so one part is %d divided by %d, which is %d." % (p, r, parts, P, P, parts, unit),
          W("s1", "2 × (%d + %d) = %d" % (p, r, parts)), W("s2", "%d ÷ %d = %d" % (P, parts, unit))),
        B("So the length is %d times %d, which is %d, and the breadth is %d times %d, which is %d." % (p, unit, L, r, unit, Bd),
          W("s3", "%d × %d = %d" % (p, unit, L)), W("s4", "%d × %d = %d" % (r, unit, Bd))),
        B("Area is length times breadth: %d times %d is %d square metres." % (L, Bd, A), W("s5", "%d × %d = %d" % (L, Bd, A))),
    ]
    if tpl == "a":
        beats.append(B("So the area is %d square metres." % A, W("ans", "Area = %s" % ans, "answer", True), MARK("ans", ans)))
    else:
        beats.append(B("Each square metre costs %d rupees: %d times %d is %d." % (c, A, c, A * c),
                       W("s6", "%d × %d = %d" % (A, c, A * c)), W("ans", "Cost = %s" % ans, "answer", True), MARK("ans", ans)))
    beats += [
        B("Check the perimeter: 2 times, %d plus %d, is %d. It matches." % (L, Bd, P), W("c1", "2 × (%d + %d) = %d" % (L, Bd, P))),
        B("So with sides in a ratio, count the parts all the way round, not just once."),
    ]
    note = ("Yes! One part is %d m, so the rectangle is %d m by %d m and its area %d sq m." % (unit, L, Bd, A)) if tpl == "a" else \
        ("Yes! The field is %d m by %d m, %d sq m, and %d × ₹%d = ₹%d." % (L, Bd, A, A, c, A * c))
    return tpl, item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=("ratio", p, r, unit, tpl))


# (type id, difficulty, how many, function)
TYPES = [
    ("floor-two-parts", "Medium", 3, m_two_parts),
    ("square-from-perimeter", "Medium", 3, m_square_back),
    ("length-more-than-breadth", "Medium", 3, m_diff_rect),
    ("paint-a-wall", "Medium", 3, m_wall),
    ("cards-from-a-sheet", "Medium", 3, m_cards),
    ("same-perimeter-square", "Medium", 3, m_same_perimeter),
    ("grass-round-beds", "Medium", 3, m_beds),
    ("square-from-area", "Medium", 4, m_square_trial),
    ("path-two-widths", "Hard", 4, h_two_widths),
    ("change-in-area", "Hard", 4, h_change),
    ("same-area-rectangle", "Hard", 4, h_same_area),
    ("four-walls", "Hard", 4, h_four_walls),
    ("sides-in-a-ratio", "Hard", 4, h_ratio),
]
