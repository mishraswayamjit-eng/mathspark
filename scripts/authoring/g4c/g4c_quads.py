"""Grade 4 Quadrilaterals (gr4_quads): new questions on the types the Grade 4 papers ask
(rectangle and square area and perimeter, working backwards from a perimeter or an area, the same
wire bent into a new shape, equal perimeters, cutting and joining squares, "length k times the
breadth", costs, the fourth angle of a quadrilateral, tiles). Each template computes its answer
two ways (see g4c_lib.item).
"""
from fractions import Fraction as F

from g4c_kit import missing_lesson
from g4c_lib import (ANS, ASK, B, Bad, FIG, G, MARK, NOTE, W, ask_order, check_it, check_sum, deg, from_text, fx, generate, inr, item,
                     pick, slip)

NODE = "gr4_quads"
UNIT_WORD = {"cm": "centimetres", "m": "metres"}


def L(v, u):
    return "%s %s" % (fx(v), u)


def SQ(v, u):
    return "%s sq %s" % (inr(v) if F(v).denominator == 1 and v >= 10000 else fx(v), u)


def RS(v):
    return "₹" + inr(v)


def prop(l, b):
    return round(min(max(l / b, 1.1), 3.0), 2)


def rect(l, b, u, **kw):
    d = {"kind": "rectangle", "length": l if isinstance(l, str) else L(l, u), "breadth": b if isinstance(b, str) else L(b, u)}
    if not isinstance(l, str) and not isinstance(b, str):
        d["proportion"] = prop(l, b)
    d.update(kw)
    return d


def mul_lines(a, b, key):
    """a × b in easy steps: (lines, words). Splits a two-digit factor into tens and ones."""
    a, b = int(a), int(b)
    if a < b:
        big, small = b, a
    else:
        big, small = a, b
    if big > 10 and big % 10 and small > 1:
        t, o = big - big % 10, big % 10
        lines = ["%d × %d = %d × %d + %d × %d" % (big, small, t, small, o, small), "%d × %d = %d" % (t, small, t * small),
                 "%d × %d = %d" % (o, small, o * small), "%d + %d = %d" % (t * small, o * small, a * b)]
        words = "Split %d into %d and %d. %d times %d is %d, and %d times %d is %d. Together, %d." % (
            big, t, o, t, small, t * small, o, small, o * small, a * b)
        return lines, words
    return ["%d × %d = %d" % (a, b, a * b)], "%d times %d is %d." % (a, b, a * b)


def W_lines(prefix, lines):
    return [W("%s%d" % (prefix, k), t) for k, t in enumerate(lines)]


# ── 1. Area of a rectangle ───────────────────────────────────────────────────

AREA_STORIES = [
    ("A rectangular classroom floor is {l} m long and {b} m wide. What is the area of the floor?", "m"),
    ("A rectangular greeting card is {l} cm long and {b} cm wide. What is its area?", "cm"),
    ("Mohan's vegetable garden is a rectangle {l} m long and {b} m wide. What area does it cover?", "m"),
    ("A rectangular photo frame is {l} cm long and {b} cm broad. What is the area of the frame's face?", "cm"),
]


def rect_area(r, i):
    l, b = r.randint(11, 48), r.randint(4, 9 if i % 2 == 0 else 19)
    if l <= b or l % 10 == 0:
        raise Bad("shape")
    story, u = AREA_STORIES[i % len(AREA_STORIES)]
    text = story.format(l=l, b=b)
    A = l * b
    check = sum(b for _ in range(l))
    show = lambda v: SQ(v, u)
    near = A + 10 * b if (A + 10 * b) != 2 * (l + b) else A - b
    slips = [slip("2 × (%d + %d)" % (l, b), "That is the perimeter, the distance round the edge: {sum}. Area is the space inside: length × breadth.", show),
             slip("%d + %d" % (l, b), "That adds the length and the breadth: {sum}. Area needs length × breadth.", show),
             check_it(show(near), "Check it: %d ÷ %d = %d, not %d. Split %d × %d into two easy parts, then add." % (near, b, near // b, l, l, b))]
    lines, words = mul_lines(l, b, "ra%d" % i)
    w = UNIT_WORD[u]
    ch, ai = ask_order("ra%d" % i, "%d × %d" % (l, b), ["%d + %d" % (l, b), "2 × (%d + %d)" % (l, b)])
    beats = [
        B("A rectangle %d %s long and %d %s wide. What is its area?" % (l, w, b, w),
          G("q", "Rectangle: length %d %s, breadth %d %s. Area = ?" % (l, u, b, u)), FIG("f", rect(l, b, u, inside="Area = ?"))),
        B("Area is the space inside: %d rows of little squares with %d in each row. Which sum counts them?" % (b, l),
          ask=ASK(ch, ai, "Adding the sides takes you along the edge. Rows of squares are counted by multiplying: %d times %d." % (l, b))),
        B("So we need %d times %d." % (l, b), W("r", "Area = length × breadth", label=True)),
        B(words, *W_lines("l", lines)),
        B("The area is %d square %s." % (A, w), ANS("a", "Area = %s" % SQ(A, u)), MARK("a", "%d" % A)),
        B("Check by going backwards: %d shared into %d rows gives %d in each row." % (A, b, l), W("c", "%d ÷ %d = %d" % (A, b, l))),
        B("For area, multiply length by breadth, and give the answer in square units."),
    ]
    return item("rect_area", "Easy" if i % 2 == 0 else "Medium", text, SQ(A, u), F(A), F(check), "Yes! %d × %d = %d." % (l, b, A), slips,
                ["Area is the space inside the rectangle.", "Area of a rectangle = length × breadth.",
                 "A similar one: 12 m by 5 m gives 12 × 5 = 60 sq m."],
                [("Area = length × breadth.", "%d × %d = %d" % (l, b, A)), ("The area is %s." % SQ(A, u), None)],
                beats, board="geometry")


# ── 2. Perimeter of a rectangle (and rounds of a field) ──────────────────────

def rect_perim(r, i):
    rounds = i % 3 == 2
    l, b = r.randint(12, 90), r.randint(5, 60)
    if l <= b:
        raise Bad("shape")
    u = "m"
    half = l + b
    P = 2 * half
    if rounds:
        k = r.randint(2, 5)
        who = pick(("rp", i), ["Sana", "Vikram", "Tara"])
        text = "%s walks %d rounds of a rectangular park %d m long and %d m wide. How far does %s walk in all?" % (who, k, l, b, "she" if who in ("Sana", "Tara") else "he")
        ans = k * P
        check = k * (l + b + l + b)
        show = lambda v: L(v, u)
        slips = [slip("2 × (%d + %d)" % (l, b), "That is one round: {sum}. %s walks %d rounds." % (who, k), show),
                 slip("%d × (%d + %d)" % (k, l, b), "That counts half a round each time: {sum}. One round is two lengths and two breadths.", show),
                 slip("%d × %d × %d" % (k, l, b), "That uses the area: {sum}. Walking round the park is the perimeter.", show)]
        ch, ai = ask_order("rp%d" % i, "No, it is half a round", ["Yes"])
        beats = [
            B("%s walks %d rounds of a park %d metres long and %d metres wide. How far in all?" % (who, k, l, b),
              G("q", "Park: %d m long, %d m wide. %d rounds." % (l, b, k)), G("q2", "Total distance = ?"),
              FIG("f", rect(l, b, u, highlight=["border"], note="%d rounds of the park = ?" % k))),
            B("One round is the perimeter of the park. One length and one width: %d plus %d is %d." % (l, b, half), W("l1", "%d + %d = %d" % (l, b, half))),
            B("Is %d metres one full round?" % half, ask=ASK(ch, ai, "%d plus %d takes you along one long side and one short side. You are at the opposite corner, only halfway round." % (l, b))),
            B("%d is only halfway. Double it for a full round: 2 times %d is %d metres." % (half, half, P), NOTE("l1", "%d" % half, "halfway round"), W("l2", "2 × %d = %d" % (half, P))),
            B("%d rounds. %d times %d is %d metres." % (k, k, P, ans), W("l3", "%d × %d = %d" % (k, P, ans))),
            B("So the total distance is %d metres." % ans, ANS("a", "Total = %d m" % ans), MARK("a", "%d" % ans)),
            B("Two things to watch: double for the full round, then multiply by the number of rounds."),
        ]
        steps = [("One round is the perimeter.", "2 × (%d + %d) = %d" % (l, b, P)), ("Multiply by the rounds.", "%d × %d = %d" % (k, P, ans)), ("The distance is %d m." % ans, None)]
        hints = ["One round of the park is its perimeter.", "Perimeter = 2 × (length + breadth). Then multiply by the number of rounds.",
                 "A similar one: a park 30 m by 20 m has perimeter 100 m, so 3 rounds are 300 m."]
        qtype, diff = "rect_rounds", "Medium"
    else:
        text = pick(("rpp", i), [
            "A rectangular playground is {l} m long and {b} m wide. What length of fence is needed to go all the way round it?",
            "A farmer puts one row of wire all around a rectangular field {l} m long and {b} m wide. How long is the wire?",
            "What is the perimeter of a rectangular school ground {l} m long and {b} m wide?",
        ]).format(l=l, b=b)
        ans = P
        check = l + b + l + b
        show = lambda v: L(v, u)
        slips = [slip("%d + %d" % (l, b), "That is only one length and one breadth, halfway round: {sum}. Double it.", show),
                 slip("%d × %d" % (l, b), "That is the area, the space inside: {sum}. The fence goes round the edge.", show),
                 slip("%d + %d + %d" % (l, l, b), "That misses one side: {sum}. A rectangle has two lengths and two breadths.", show)]
        ch, ai = ask_order("rpp%d" % i, "No, it is half a round", ["Yes"])
        beats = [
            B("A rectangle %d metres long and %d metres wide. We want the distance all the way round it." % (l, b),
              G("q", "Rectangle: %d m long, %d m wide. Perimeter = ?" % (l, b)), FIG("f", rect(l, b, u, highlight=["border"], note="Perimeter = ?"))),
            B("One length and one width: %d plus %d is %d." % (l, b, half), W("l1", "%d + %d = %d" % (l, b, half))),
            B("Is %d metres the whole way round?" % half, ask=ASK(ch, ai, "One length and one breadth take you to the opposite corner, only halfway round.")),
            B("Halfway. Double it: 2 times %d is %d." % (half, P), NOTE("l1", "%d" % half, "halfway round"), W("l2", "2 × %d = %d" % (half, P))),
            B("So the perimeter is %d metres." % P, ANS("a", "Perimeter = %d m" % P), MARK("a", "%d" % P)),
            B("Check by adding all four sides: %d, %d, %d and %d make %d." % (l, b, l, b, P), W("c", "%d + %d + %d + %d = %d" % (l, b, l, b, P))),
            B("The perimeter is two lengths and two breadths. Add one of each, then double."),
        ]
        steps = [("Add one length and one breadth.", "%d + %d = %d" % (l, b, half)), ("Double it.", "2 × %d = %d" % (half, P)), ("The perimeter is %d m." % P, None)]
        hints = ["The fence goes all the way round the edge.", "Perimeter = 2 × (length + breadth).",
                 "A similar one: 20 m by 15 m gives 2 × 35 = 70 m."]
        qtype, diff = "rect_perim", "Easy"
    return item(qtype, diff, text, L(ans, u), F(ans), F(check), "Yes! That is %s." % L(ans, u), slips, hints, steps, beats, board="geometry")


# ── 3. Square: perimeter to area ─────────────────────────────────────────────

def sq_perim_area(r, i):
    s = r.randint(5, 25)
    P = 4 * s
    A = s * s
    story, u = pick(("spa", i), [
        ("The perimeter of a square is {P} {u}. What is its area?", "cm"),
        ("The perimeter of a square is {P} {u}. What is its area?", "m"),
        ("A square handkerchief has a perimeter of {P} {u}. What is its area?", "cm"),
        ("A square garden has a fence {P} {u} long all round it. What is the area of the garden?", "m"),
    ])
    text = story.format(P=P, u=u)
    check = next(k for k in range(1, 100) if 4 * k == P) ** 2
    show = lambda v: SQ(v, u)
    assert (P // 2) ** 2 != A
    slips = [slip("%d + %d" % (s, s), "The side is right, %d ÷ 4 = %d, but this adds side + side: {sum}. The area is side × side." % (P, s), show),
             slip("%d × %d" % (P // 2, P // 2), "That uses half the perimeter as the side: {sum}. A square has 4 equal sides, so divide by 4.", show),
             from_text(show(P), "%d is the perimeter: this stops there. The area is side × side." % P)]
    if len({x[0] for x in slips} | {SQ(A, u)}) != 4:
        raise Bad("dup")
    w = UNIT_WORD[u]
    ch, ai = ask_order("spa%d" % i, "%d ÷ 4" % P, ["%d ÷ 2" % P, "%d × 4" % P])
    beats = [
        B("A square has a perimeter of %d %s. We want its area." % (P, w),
          G("q", "Square: perimeter = %d %s. Area = ?" % (P, u)), FIG("f", {"kind": "rectangle", "length": "?", "square": True, "highlight": ["border"], "note": "Perimeter = %d %s" % (P, u)})),
        B("First we need the side. A square has 4 equal sides that share the %d. Which sum gives one side?" % P,
          ask=ASK(ch, ai, "The perimeter is 4 equal sides put together. To find one side, share %d among 4." % P)),
        B("%d divided by 4 is %d. So each side is %d %s." % (P, s, s, w), W("l1", "%d ÷ 4 = %d" % (P, s)), NOTE("l1", "%d" % s, "side")),
        B("Now the area: side times side. %d times %d is %d." % (s, s, A), W("l2", "%d × %d = %d" % (s, s, A))),
        B("So the area is %d square %s." % (A, w), ANS("a", "Area = %s" % SQ(A, u)), MARK("a", "%d" % A)),
        B("Check: 4 sides of %d make %d, the perimeter we were given." % (s, P), W("c", "4 × %d = %d" % (s, P))),
        B("From the perimeter, find the side first. Then side times side gives the area."),
    ]
    return item("sq_perim_area", "Medium", text, SQ(A, u), F(A), F(check), "Yes! The side is %s, and %d × %d = %d." % (L(s, u), s, s, A), slips,
                ["Find the side of the square first.", "Side = perimeter ÷ 4. Then area = side × side.",
                 "A similar one: perimeter 20 cm gives side 5 cm, so the area is 5 × 5 = 25 sq cm."],
                [("Side = perimeter ÷ 4.", "%d ÷ 4 = %d" % (P, s)), ("Area = side × side.", "%d × %d = %d" % (s, s, A)), ("The area is %s." % SQ(A, u), None)],
                beats, board="geometry")


# ── 4. Rectangle backwards: breadth from perimeter, or from area ─────────────

def rect_back(r, i):
    mode = ["perim", "perim", "perim", "perim", "area", "area", "area"][i % 7]
    l, b = r.randint(9, 40), r.randint(4, 30)
    if l <= b:
        raise Bad("shape")
    u = "cm"
    if mode == "perim":
        P = 2 * (l + b)
        half = l + b
        text = pick(("rbp", i), [
            "The perimeter of a rectangle is {P} cm. Its length is {l} cm. What is its breadth?",
            "A rectangular photo has a border {P} cm long all round it. The photo is {l} cm long. How wide is it?",
        ]).format(P=P, l=l)
        ans, check = F(b), F(P - 2 * l, 2)
        show = lambda v: L(v, u)
        slips = [slip("%d − %d" % (P, l), "That takes one length from the whole perimeter: {sum}. Another length and two breadths are still in it.", show),
                 slip("%d − 2 × %d" % (P, l), "That is both breadths together: {sum}. Each breadth is half of it.", show),
                 slip("%d ÷ 2" % P, "That is one length and one breadth together, halfway round: {sum}. Take the length away from it.", show)]
        ch, ai = ask_order("rbp%d" % i, "%d − %d" % (half, l), ["%d − %d" % (P, l), "%d + %d" % (half, l)])
        beats = [
            B("The perimeter of a rectangle is %d centimetres, and its length is %d. What is the breadth?" % (P, l),
              G("q", "Rectangle: perimeter = %d cm, length = %d cm. Breadth = ?" % (P, l)), FIG("f", rect(l, "?", u, note="Perimeter = %d cm" % P))),
            B("The perimeter is two lengths and two breadths. So half of it is one length plus one breadth. Half of %d is %d." % (P, half),
              W("l1", "%d ÷ 2 = %d" % (P, half)), NOTE("l1", "%d" % half, "length + breadth")),
            B("Length plus breadth is %d, and the length is %d. How do we find the breadth?" % (half, l),
              ask=ASK(ch, ai, "%d is the whole way round. One length and one breadth make only %d. So we take %d away from %d." % (P, half, l, half))),
            B("%d minus %d is %d." % (half, l, b), W("l2", "%d − %d = %d" % (half, l, b))),
            B("The breadth is %d centimetres." % b, ANS("a", "Breadth = %d cm" % b), MARK("a", "%d" % b)),
            B("The trap is taking %d from %d straight away. That removes one length, but another length and two breadths are still there." % (l, P)),
            B("Check: %d plus %d is %d, and double %d is %d. It fits." % (l, b, half, half, P), W("c", "2 × (%d + %d) = %d" % (l, b, P))),
        ]
        steps = [("Half the perimeter is length + breadth.", "%d ÷ 2 = %d" % (P, half)), ("Take away the length.", "%d − %d = %d" % (half, l, b)),
                 ("The breadth is %d cm." % b, None)]
        hints = ["The perimeter is two lengths and two breadths.", "Halve the perimeter to get length + breadth, then take away the length.",
                 "A similar one: perimeter 30 cm, length 9 cm. 30 ÷ 2 = 15, and 15 − 9 = 6 cm."]
        diff = "Medium"
    else:
        A = l * b
        text = pick(("rba", i), [
            "The area of a rectangle is {A} sq cm and its length is {l} cm. What is its breadth?",
            "A rectangular sticker covers {A} sq cm. It is {l} cm long. How wide is it?",
        ]).format(A=A, l=l)
        ans, check = F(b), F(A, l)
        show = lambda v: L(v, u)

        def times_check(v):
            return check_it(show(v), "Check it: %d × %d = %d, not %d." % (l, v, l * v, A))
        slips = [slip("%d − %d" % (A, l), "That takes the length from the area: {sum}. Area is length × breadth, so divide.", show),
                 slip("%d ÷ 2 − %d" % (A, l), "That treats the area like a perimeter: {sum}. Area ÷ length gives the breadth.", show)
                 if (A % 2 == 0 and A // 2 - l > 0 and A // 2 - l != b) else times_check(b + 10),
                 times_check(b + 1 if b + 1 != l else b + 2)]
        if len({x[0] for x in slips} | {L(b, u)}) != 4:
            raise Bad("dup")
        ch, ai = ask_order("rba%d" % i, "%d ÷ %d" % (A, l), ["%d − %d" % (A, l), "%d × %d" % (A, l)])
        beats = [
            B("A rectangle has an area of %d square centimetres and a length of %d. What is its breadth?" % (A, l),
              G("q", "Rectangle: area = %d sq cm, length = %d cm. Breadth = ?" % (A, l)), FIG("f", rect(l, "?", u, inside="Area = %d sq cm" % A))),
            B("Area is length times breadth. So %d times the breadth makes %d." % (l, A), W("r", "length × breadth = area", label=True)),
            B("Which sum gives the breadth?", ask=ASK(ch, ai, "Going backwards from a times sum means dividing. Share %d into %d equal rows." % (A, l))),
            B("%d divided by %d is %d." % (A, l, b), W("l1", "%d ÷ %d = %d" % (A, l, b))),
            B("So the breadth is %d centimetres." % b, ANS("a", "Breadth = %d cm" % b), MARK("a", "%d" % b)),
            B("Check: %d times %d is %d, the area." % (l, b, A), W("c", "%d × %d = %d" % (l, b, A))),
            B("Area to a side: divide the area by the side you know."),
        ]
        steps = [("Area = length × breadth, so breadth = area ÷ length.", "%d ÷ %d = %d" % (A, l, b)), ("The breadth is %d cm." % b, None)]
        hints = ["Area = length × breadth.", "Divide the area by the length.", "A similar one: area 48 sq cm, length 8 cm, so breadth = 48 ÷ 8 = 6 cm."]
        diff = "Medium"
    return item("rect_back_" + mode, diff, text, L(ans, u), ans, check, "Yes! The breadth is %s." % L(ans, u), slips, hints, steps, beats, board="geometry")


# ── 5. The same wire bent into another shape ─────────────────────────────────

def wire(r, i):
    mode = ["to_square", "to_square", "to_square", "to_rect", "to_rect", "to_rect"][i % 6]
    u = "cm"
    if mode == "to_square":
        l, b = r.randint(10, 40), r.randint(4, 30)
        if l <= b or (l + b) % 2:
            raise Bad("shape")
        P = 2 * (l + b)
        s = P // 4
        text = pick(("wsq", i), [
            "A wire is bent into a rectangle {l} cm long and {b} cm wide. The same wire is then bent into a square. What is the side of the square?",
            "Asha bends a wire into a rectangle of length {l} cm and breadth {b} cm. She opens it out and bends it into a square. How long is each side of the square?",
        ]).format(l=l, b=b)
        ans, check = F(s), F(l + b, 2)
        show = lambda v: L(v, u)
        v = s + 4 if s + 4 != l + b else s + 2
        slips = [slip("%d + %d" % (l, b), "That is half the wire: {sum}. The square has 4 sides, so share the whole %d cm among 4." % P, show),
                 slip("2 × (%d + %d)" % (l, b), "That is the whole wire: {sum}. Each side of the square is a quarter of it.", show),
                 check_it(show(v), "Check it: 4 × %d = %d, not %d." % (v, 4 * v, P))]
        ch, ai = ask_order("wsq%d" % i, "perimeter", ["area", "length"])
        ch2, ai2 = ask_order("wsr%d" % i, "%d ÷ 4" % P, ["%d ÷ 2" % P, "%d × 4" % P])
        beats = [
            B("A wire is bent into a rectangle, %d centimetres by %d. Then the same wire is bent into a square. How long is each side of the square?" % (l, b),
              G("q", "Wire: rectangle %d cm by %d cm, then a square. Side = ?" % (l, b)),
              FIG("f", rect(l, b, u, note="The same wire is bent into a square. Side = ?"))),
            B("The wire goes all the way round the rectangle. So the length of the wire is the rectangle's what?",
              ask=ASK(ch, ai, "The wire is the edge of the shape, not the space inside. The distance round the edge is the perimeter.")),
            B("One length and one width make %d plus %d, which is %d. That is halfway round." % (l, b, l + b), W("l1", "%d + %d = %d" % (l, b, l + b)), NOTE("l1", "%d" % (l + b), "halfway round")),
            B("Double it for the whole wire. 2 times %d is %d centimetres." % (l + b, P), W("l2", "2 × %d = %d" % (l + b, P)), NOTE("l2", "%d" % P, "the wire")),
            B("Now the same %d centimetres is bent into a square, and a square has 4 equal sides. What do we do with %d?" % (P, P),
              ask=ASK(ch2, ai2, "The wire is shared equally among the 4 sides of the square. Sharing equally means dividing by 4.")),
            B("%d divided by 4 is %d." % (P, s), W("l3", "%d ÷ 4 = %d" % (P, s))),
            B("So each side of the square is %d centimetres." % s, ANS("a", "Side of the square = %d cm" % s), MARK("a", "%d" % s)),
            B("Check: 4 sides of %d make %d, the whole wire. It fits." % (s, P), W("c", "4 × %d = %d" % (s, P))),
            B("Same wire means same perimeter. Find the perimeter first, then share it among the new sides."),
        ]
        steps = [("The wire is the rectangle's perimeter.", "2 × (%d + %d) = %d" % (l, b, P)), ("A square shares it among 4 sides.", "%d ÷ 4 = %d" % (P, s)),
                 ("Each side is %d cm." % s, None)]
        hints = ["The length of the wire is the perimeter of the rectangle.", "Find the perimeter, then divide it by 4 for the square.",
                 "A similar one: a 16 cm by 12 cm rectangle uses 56 cm of wire, so the square's side is 56 ÷ 4 = 14 cm."]
        diff = "Medium"
    else:
        s = r.randint(8, 30)
        P = 4 * s
        l = r.randint(s + 2, 2 * s - 1)
        b = P // 2 - l
        if b <= 0 or b >= l:
            raise Bad("shape")
        text = pick(("wrc", i), [
            "A wire is bent into a square of side {s} cm. The same wire is then bent into a rectangle {l} cm long. How wide is the rectangle?",
            "Kabir makes a square of side {s} cm with a piece of wire. He then uses the same wire to make a rectangle of length {l} cm. What is the breadth of the rectangle?",
        ]).format(s=s, l=l)
        ans, check = F(b), F(2 * s - l)
        show = lambda v: L(v, u)
        slips = [slip("%d − %d" % (P, l), "That takes one length from the whole wire, 4 × %d = %d: {sum}. The rectangle has two lengths and two breadths." % (s, P), show),
                 slip("%d − 2 × %d" % (P, l), "That is both breadths together: {sum}. Each breadth is half of it.", show),
                 from_text(show(s), "%d cm is the side of the square. The rectangle is longer, so its breadth is shorter." % s)]
        if len({x[0] for x in slips} | {L(b, u)}) != 4:
            raise Bad("dup")
        half = P // 2
        ch, ai = ask_order("wrc%d" % i, "%d − %d" % (half, l), ["%d − %d" % (P, l), "%d + %d" % (half, l)])
        beats = [
            B("A wire is bent into a square of side %d centimetres. Then the same wire becomes a rectangle %d long. How wide is the rectangle?" % (s, l),
              G("q", "Wire: square of side %d cm, then a rectangle." % s), G("q2", "Rectangle length %d cm. Breadth = ?" % l),
              FIG("f", {"kind": "rectangle", "length": "%d cm" % s, "square": True, "highlight": ["border"], "note": "Same wire: a rectangle %d cm long" % l})),
            B("The wire is the square's perimeter: 4 sides of %d. 4 times %d is %d." % (s, s, P), W("l1", "4 × %d = %d" % (s, P)), NOTE("l1", "%d" % P, "the wire")),
            B("The rectangle uses the same %d centimetres. Half of it is one length plus one breadth: %d." % (P, half), W("l2", "%d ÷ 2 = %d" % (P, half))),
            B("The length is %d. How do we find the breadth?" % l, ask=ASK(ch, ai, "One length and one breadth make %d. Take the length away from %d." % (half, half))),
            B("%d minus %d is %d." % (half, l, b), W("l3", "%d − %d = %d" % (half, l, b))),
            B("So the rectangle is %d centimetres wide." % b, ANS("a", "Breadth = %d cm" % b), MARK("a", "%d" % b)),
            B("Check: 2 times %d plus %d is %d, the whole wire." % (l, b, P), W("c", "2 × (%d + %d) = %d" % (l, b, P))),
            B("Same wire, same perimeter. Halve it to get length plus breadth, then take away the length."),
        ]
        steps = [("The wire is the square's perimeter.", "4 × %d = %d" % (s, P)), ("Half of it is length + breadth.", "%d ÷ 2 = %d" % (P, half)),
                 ("Take away the length.", "%d − %d = %d" % (half, l, b))]
        hints = ["The wire is the perimeter of the square.", "The rectangle has the same perimeter. Halve it, then take away the length.",
                 "A similar one: a square of side 10 cm uses 40 cm. A rectangle 12 cm long is 20 − 12 = 8 cm wide."]
        diff = "Hard"
    return item("wire_" + mode, diff, text, L(ans, u), ans, check, "Yes! That is %s." % L(ans, u), slips, hints, steps, beats, board="geometry")


# ── 6. Equal perimeters: area of the square ──────────────────────────────────

def equal_perim(r, i):
    mode = ["rect", "rect", "rect", "tri", "tri", "tri"][i % 6]
    u = "cm"
    if mode == "rect":
        l, b = r.randint(8, 40), r.randint(2, 30)
        if l <= b or (l + b) % 2:
            raise Bad("shape")
        P = 2 * (l + b)
        s = P // 4
        text = pick(("epr", i), [
            "The perimeter of a square is equal to the perimeter of a rectangle {l} cm long and {b} cm wide. What is the area of the square?",
            "A square and a rectangle have the same perimeter. The rectangle is {l} cm by {b} cm. Find the area of the square.",
        ]).format(l=l, b=b)
        lead = [W("l1", "%d + %d = %d" % (l, b, l + b)), W("l2", "2 × %d = %d" % (l + b, P))]
        lead_say = "First the rectangle's perimeter. %d plus %d is %d. That is halfway round, so double it: %d." % (l, b, l + b, P)
        given = [G("q", "Perimeter of square = perimeter of rectangle %d cm by %d cm" % (l, b)) if len("Perimeter of square = perimeter of rectangle %d cm by %d cm" % (l, b)) <= 60
                 else G("q", "Square's perimeter = rectangle %d cm by %d cm" % (l, b)), G("q2", "Area of the square = ?")]
        fig = {"kind": "polygon", "points": [[0, 0], [12, 0], [12, 3], [0, 3]], "edges": ["%d cm" % l, None, None, "%d cm" % b], "note": "A square has the same perimeter. Area of the square = ?"}
        extra = ("Here is something neat. The rectangle's area is %d times %d, only %d. Same perimeter, but the square holds more." % (l, b, l * b), W("l5", "%d × %d = %d" % (l, b, l * b))) if s * s > l * b else None
        show = lambda v: SQ(v, u)
        slips = [slip("%d × %d" % (l, b), "That is the rectangle's area: {sum}. The square has the same perimeter, not the same area.", show),
                 slip("2 × (%d + %d)" % (l, b), "That is the perimeter: {sum}. The area is side × side.", show),
                 slip("%d × %d" % (l + b, l + b), "That uses half the perimeter, %d + %d = %d, as the side: {sum}. A square's side is the perimeter ÷ 4." % (l, b, l + b), show)]
        hint3 = "A similar one: a rectangle 16 cm by 4 cm has perimeter 40 cm, so the square's side is 10 cm and its area is 100 sq cm."
        first = ("The rectangle's perimeter.", "2 × (%d + %d) = %d" % (l, b, P))
    else:
        t = r.randint(4, 24)
        P = 3 * t
        if P % 4:
            raise Bad("not whole")
        s = P // 4
        if s == 3:
            # The old third option (side × side + side) equalled the perimeter here, so side 3 was
            # always drawn again; keep that, so every question of this type stays as it was.
            raise Bad("side 3")
        text = pick(("ept", i), [
            "A square has the same perimeter as an equilateral triangle of side {t} cm. What is the area of the square?",
            "A wire is bent into an equilateral triangle of side {t} cm. The same wire is then bent into a square. What is the area of the square?",
        ]).format(t=t)
        lead = [W("l1", "3 × %d = %d" % (t, P))]
        lead_say = "First the triangle's perimeter. It has 3 equal sides of %d. 3 times %d is %d." % (t, t, P)
        given = [G("q", "Square's perimeter = equilateral triangle of side %d cm" % t), G("q2", "Area of the square = ?")]
        fig = {"kind": "triangle", "shape": "equilateral", "sides": {"ab": "%d cm" % t, "bc": "%d cm" % t, "ca": "%d cm" % t}, "note": "A square has the same perimeter. Area = ?"}
        extra = None
        show = lambda v: SQ(v, u)
        # 4 × side is the perimeter itself, so that slip cannot be a second option: half the
        # perimeter used as the side is the third slip instead.
        slips = [slip("%d × %d" % (t, t), "That uses the triangle's side as the square's side: {sum}. Find the perimeter first, then divide by 4.", show),
                 slip("3 × %d" % t, "That is the perimeter: {sum}. The area is side × side.", show),
                 slip("%d × %d" % (P // 2, P // 2), "That uses half the perimeter, %d ÷ 2 = %d, as the side: {sum}. A square's side is the perimeter ÷ 4." % (P, P // 2), show)]
        hint3 = "A similar one: a triangle of side 8 cm has perimeter 24 cm, so the square's side is 6 cm and its area is 36 sq cm."
        first = ("The triangle's perimeter.", "3 × %d = %d" % (t, P))
    A = s * s
    check = (P // 4) * (P // 4)
    if len({x[0] for x in slips} | {SQ(A, u)}) != 4:
        raise Bad("dup")
    ch, ai = ask_order("epq%d" % i, "%d cm" % s, ["%d cm" % (P // 2), "%d cm" % (s + 2 if s + 2 != P // 2 else s + 3)])
    beats = [
        B("A square has the same perimeter as this shape. We want the area of the square.", *given, FIG("f", fig)),
        B(lead_say, *lead),
        B("The square's perimeter is also %d centimetres. How long is each side of the square?" % P,
          ask=ASK(ch, ai, "A square has 4 equal sides. Share the %d centimetres among all 4 of them." % P)),
        B("%d divided by 4 is %d. The side of the square is %d centimetres." % (P, s, s), W("l3", "%d ÷ 4 = %d" % (P, s))),
        B("Now the area: side times side. %d times %d is %d." % (s, s, A), W("l4", "%d × %d = %d" % (s, s, A))),
        B("The area of the square is %d square centimetres." % A, ANS("a", "Area of square = %s" % SQ(A, u)), MARK("a", "%d" % A)),
    ]
    if extra:
        beats.append(B(extra[0], extra[1]))
    beats.append(B("Same perimeter links the two shapes. From the perimeter we find the side, then side times side gives the area."))
    return item("equal_perim_" + mode, "Hard", text, SQ(A, u), F(A), F(check), "Yes! The square's side is %d cm, so its area is %d sq cm." % (s, A), slips,
                ["Both shapes have the same perimeter. Find that perimeter first.", "Divide the perimeter by 4 for the square's side, then multiply side × side.", hint3],
                [first, ("The square's side.", "%d ÷ 4 = %d" % (P, s)), ("The square's area.", "%d × %d = %d" % (s, s, A))],
                beats, board="geometry")


# ── 7. Cutting a rectangle into squares; squares joined in a row ─────────────

def cut_join(r, i):
    u = "cm"
    if i % 2 == 0:
        s = r.randint(2, 9)
        k = r.randint(3, 6)
        l = k * s
        text = pick(("cut", i), [
            "A rectangle {l} cm long and {s} cm wide is cut into {k} equal squares. By how much is the total perimeter of the {k} squares more than the perimeter of the rectangle?",
            "A strip of card {l} cm long and {s} cm wide is cut into {k} equal squares. How much more is the sum of the perimeters of the squares than the perimeter of the strip?",
        ]).format(l=l, s=s, k=k)
        sq_total = k * 4 * s
        rp = 2 * (l + s)
        ans = sq_total - rp
        check = (k - 1) * 2 * s
        show = lambda v: L(v, u)
        assert (k - 1) * s != ans
        slips = [slip("%d × 4 × %d" % (k, s), "That is the squares' total: {sum}. The question asks how much MORE than the rectangle's %d cm." % rp, show),
                 slip("2 × (%d + %d)" % (l, s), "That is the rectangle's perimeter: {sum}. Find the squares' total and subtract.", show),
                 slip("%d × %d" % (k - 1, s), "That counts each of the %d cuts once: {sum}. Every cut makes TWO new edges, one on each piece." % (k - 1), show)]
        if len({x[0] for x in slips} | {L(ans, u)}) != 4:
            raise Bad("dup")
        ch, ai = ask_order("cut%d" % i, "The cuts make new edges", ["The squares are bigger", "The paper got bigger"])
        beats = [
            B("A rectangle %d centimetres long and %d wide is cut into %d equal squares. How much more is the squares' total perimeter?" % (l, s, k),
              G("q", "Rectangle %d cm by %d cm, cut into %d equal squares." % (l, s, k)), G("q2", "Squares' perimeters − rectangle's perimeter = ?"),
              FIG("f", {"kind": "rectangle", "length": "%d cm" % l, "breadth": "%d cm" % s, "grid": {"cols": k, "rows": 1}, "note": "Cut into %d equal squares" % k})),
            B("First the squares. The rectangle is %d wide, so each square has a side of %d. Its perimeter is 4 times %d, which is %d." % (s, s, s, 4 * s),
              W("l1", "4 × %d = %d" % (s, 4 * s)), NOTE("l1", "%d" % (4 * s), "one square")),
            B("There are %d squares. %d times %d is %d centimetres in all." % (k, k, 4 * s, sq_total), W("l2", "%d × %d = %d" % (k, 4 * s, sq_total)), NOTE("l2", "%d" % sq_total, "all squares")),
            B("Now the rectangle. Length plus breadth is %d plus %d, which is %d. Double it: %d centimetres." % (l, s, l + s, rp), W("l3a", "%d + %d = %d" % (l, s, l + s)), W("l3", "2 × %d = %d" % (l + s, rp)), NOTE("l3", "%d" % rp, "rectangle")),
            B("The squares have %d and the rectangle has %d. Same paper! So why do the squares have more?" % (sq_total, rp),
              ask=ASK(ch, ai, "Each cut opens up two fresh edges, one on each side of the cut. Those edges were hidden inside the rectangle before.")),
            B("Every cut makes new edges. %d minus %d is %d." % (sq_total, rp, ans), W("l4", "%d − %d = %d" % (sq_total, rp, ans))),
            B("The squares have %d centimetres more." % ans, ANS("a", "%d cm more" % ans), MARK("a", "%d" % ans)),
            B("Check with the cuts. %d cuts, each making 2 new edges of %d centimetres." % (k - 1, s), W("c", "%d × 2 × %d = %d" % (k - 1, s, ans))),
            B("Read the last words carefully. It asks how much more, so find both totals and subtract."),
        ]
        steps = [("Perimeter of all the squares.", "%d × 4 × %d = %d" % (k, s, sq_total)), ("Perimeter of the rectangle.", "2 × (%d + %d) = %d" % (l, s, rp)),
                 ("Subtract.", "%d − %d = %d" % (sq_total, rp, ans))]
        hints = ["Each square has a side equal to the width of the rectangle.", "Find the total perimeter of the squares and the perimeter of the rectangle, then subtract.",
                 "A similar one: a 4 cm by 1 cm strip cut into 4 squares: 16 cm − 10 cm = 6 cm more."]
        qtype, diff = "cut_squares", "Hard"
        val = F(ans)
    else:
        s = r.randint(2, 12)
        n = r.randint(3, 8)
        text = pick(("join", i), [
            "{n} equal squares, each of side {s} cm, are placed side by side in a row to make a rectangle. What is the perimeter of the rectangle?",
            "Meena puts {n} square tiles of side {s} cm in one straight row, edge to edge. What is the perimeter of the long rectangle they make?",
        ]).format(n=n, s=s)
        l = n * s
        ans = 2 * (l + s)
        check = (2 * n + 2) * s
        show = lambda v: L(v, u)
        slips = [slip("%d × 4 × %d" % (n, s), "That adds the perimeters of all the squares: {sum}. The edges where squares touch are inside the rectangle.", show),
                 slip("%d × %d + %d" % (n, s, s), "That is one length and one breadth, only halfway round: {sum}. Double it.", show),
                 slip("2 × %d × %d" % (n, s), "That counts only the two long sides: {sum}. It forgets the two short ends of the rectangle.", show)]
        ch, ai = ask_order("join%d" % i, "%d cm" % l, ["%d cm" % s, "%d cm" % (4 * s)])
        beats = [
            B("%d equal squares with sides of %d centimetres are placed in a row. What is the perimeter of the rectangle they make?" % (n, s),
              G("q", "%d squares of side %d cm in a row. Perimeter = ?" % (n, s)),
              FIG("f", {"kind": "rectangle", "length": "%d cm" % l, "breadth": "%d cm" % s, "grid": {"cols": n, "rows": 1}, "note": "Perimeter = ?"})),
            B("The rectangle is as wide as one square, %d centimetres. How long is it?" % s, ask=ASK(ch, ai, "The %d squares sit end to end, so the length is %d sides of %d." % (n, n, s))),
            B("%d times %d is %d. So the rectangle is %d by %d." % (n, s, l, l, s), W("l1", "%d × %d = %d" % (n, s, l))),
            B("Length plus breadth: %d plus %d is %d. That is halfway round." % (l, s, l + s), W("l2", "%d + %d = %d" % (l, s, l + s))),
            B("Double it: 2 times %d is %d." % (l + s, ans), W("l3", "2 × %d = %d" % (l + s, ans))),
            B("So the perimeter is %d centimetres." % ans, ANS("a", "Perimeter = %d cm" % ans), MARK("a", "%d" % ans)),
            B("Check by counting edges round the outside: %d on top, %d underneath and 1 at each end make %d edges of %d." % (n, n, 2 * n + 2, s), W("c", "%d × %d = %d" % (2 * n + 2, s, ans))),
            B("When squares are joined, the edges that touch go inside. Only the outside counts."),
        ]
        steps = [("Length of the rectangle.", "%d × %d = %d" % (n, s, l)), ("Perimeter.", "2 × (%d + %d) = %d" % (l, s, ans)), ("The perimeter is %d cm." % ans, None)]
        hints = ["The squares make one long rectangle.", "Find the length and the breadth of the long rectangle first, then use 2 × (length + breadth).",
                 "A similar one: 5 squares of side 2 cm make a 10 cm by 2 cm rectangle, perimeter 24 cm."]
        qtype, diff = "join_squares", "Medium"
        val = F(ans)
    return item(qtype, diff, text, L(val, u), val, F(check), "Yes! That is %s." % L(val, u), slips, hints, steps, beats, board="geometry")


# ── 8. Length k times the breadth, perimeter given: area ─────────────────────

def k_times(r, i):
    k = [2, 3, 2, 4, 3, 5][i % 6]
    b = r.randint(3, 15)
    l = k * b
    P = 2 * (l + b)
    A = l * b
    u = "cm" if i % 2 == 0 else "m"
    text = pick(("kt", i), [
        "The length of a rectangle is {k} times its breadth. Its perimeter is {P} {u}. What is its area?",
        "A rectangular garden is {k} times as long as it is wide. The fence round it is {P} {u} long. What is the area of the garden?",
    ]).format(k=k, P=P, u=u)
    half = P // 2
    n = k + 1
    check = (F(P, 2 * n)) * (F(P, 2 * n) * k)
    show = lambda v: SQ(v, u)
    if P % 4 == 0 and (P // 4) ** 2 != A:
        first = slip("%d × %d" % (P // 4, P // 4), "That treats the rectangle as a square, with side %d ÷ 4 = %d: {sum}. Its length is %d times its breadth." % (P, P // 4, k), show)
    else:
        # A square's side would not be whole: the slip of sharing the whole perimeter, not half of it.
        first = slip("%d × %d" % (2 * k * b, 2 * b), "That shares the whole perimeter into %d parts, %d ÷ %d = %d, instead of half of it, so both sides come out twice as long: {sum}. Share half the perimeter, %d ÷ 2 = %d." % (
            n, P, n, 2 * b, P, half), show)
    assert b * b * k * 2 != A
    slips = [first,
             slip("%d × %d × 2" % (l, b), "That doubles the area: {sum}. The area is just length × breadth, with length = %d × breadth." % k, show),
             from_text(show(P), "%d is the perimeter. The area is length × breadth." % P)]
    if len({x[0] for x in slips} | {SQ(A, u)}) != 4:
        raise Bad("dup")
    w = UNIT_WORD[u]
    ch, ai = ask_order("kt%d" % i, "%d parts" % n, ["%d parts" % k, "%d parts" % (2 * n)])
    beats = [
        B("The length of this rectangle is %d times its breadth, and its perimeter is %d %s. We want its area." % (k, P, w),
          G("q", "Length = %d × breadth. Perimeter = %d %s." % (k, P, u)), G("q2", "Area = ?"),
          FIG("f", {"kind": "rectangle", "length": "%d parts" % k, "breadth": "1 part", "proportion": min(k, 3), "note": "Perimeter = %d %s" % (P, u)})),
        B("Half the perimeter is one length and one breadth. Half of %d is %d." % (P, half), W("l1", "%d ÷ 2 = %d" % (P, half)), NOTE("l1", "%d" % half, "length + breadth")),
        B("Call the breadth 1 part. Then the length is %d parts. How many parts make length plus breadth?" % k,
          ask=ASK(ch, ai, "The breadth is 1 part and the length is %d parts. Together that is %d plus 1." % (k, k))),
        B("%d parts make %d. So 1 part is %d divided by %d, which is %d." % (n, half, half, n, b), W("l2", "%d + 1 = %d" % (k, n)), W("l3", "%d ÷ %d = %d" % (half, n, b))),
        B("The breadth is %d, and the length is %d times %d, which is %d." % (b, k, b, l), W("l4", "%d × %d = %d" % (k, b, l))),
        B("Now the area: %d times %d is %d." % (l, b, A), W("l5", "%d × %d = %d" % (l, b, A))),
        B("So the area is %d square %s." % (A, w), ANS("a", "Area = %s" % SQ(A, u)), MARK("a", "%d" % A)),
        B("Check: 2 times %d plus %d makes %d, the perimeter." % (l, b, P), W("c", "2 × (%d + %d) = %d" % (l, b, P))),
        B("Share half the perimeter into parts first. Then find the length and breadth, and only then the area."),
    ]
    return item("k_times", "Hard", text, SQ(A, u), F(A), check, "Yes! The breadth is %d and the length is %d, so the area is %d." % (b, l, A), slips,
                ["Half the perimeter is length + breadth.", "If the breadth is 1 part, the length is %d parts: %d parts share half the perimeter." % (k, n),
                 "A similar one: length 2 times breadth, perimeter 36 cm. Half is 18 = 3 parts, so breadth 6, length 12, area 72 sq cm."],
                [("Half the perimeter.", "%d ÷ 2 = %d" % (P, half)), ("%d parts share it, so the breadth is 1 part." % n, "%d ÷ %d = %d" % (half, n, b)),
                 ("The length.", "%d × %d = %d" % (k, b, l)), ("The area.", "%d × %d = %d" % (l, b, A))],
                beats, board="geometry")


# ── 9. Costs: fencing (perimeter) or flooring (area) ─────────────────────────

def cost(r, i):
    fence = i % 2 == 0
    l, b = r.randint(8, 40), r.randint(5, 25)
    if l <= b:
        raise Bad("shape")
    if fence:
        rate = r.choice([5, 8, 10, 12, 15, 20, 25])
        P = 2 * (l + b)
        ans = P * rate
        text = pick(("cf", i), [
            "A rectangular plot is {l} m long and {b} m wide. Fencing costs ₹{c} for each metre. What is the cost of fencing the plot all round?",
            "A school puts a wire all round its rectangular garden, {l} m by {b} m. The wire costs ₹{c} a metre. What is the total cost?",
        ]).format(l=l, b=b, c=rate)
        check = (l + b + l + b) * rate
        slips = [slip("%d × %d × %d" % (l, b, rate), "That uses the area: {sum}. Fencing goes round the edge, so use the perimeter.", RS),
                 slip("(%d + %d) × %d" % (l, b, rate), "That uses only half the perimeter: {sum}. The fence goes all the way round.", RS),
                 slip("2 × (%d + %d)" % (l, b), "That is the perimeter in metres: {sum}. Multiply it by ₹%d for each metre." % rate, RS)]
        ch, ai = ask_order("cf%d" % i, "perimeter", ["area"])
        lines, words = mul_lines(P, rate, "cf%d" % i)
        beats = [
            B("A plot %d metres by %d metres is fenced all round. Fencing costs %d rupees for each metre. What is the total cost?" % (l, b, rate),
              G("q", "Plot %d m by %d m. Fence ₹%d per m. Cost = ?" % (l, b, rate)), FIG("f", rect(l, b, "m", highlight=["border"], note="Fence all round: ₹%d per m" % rate))),
            B("The fence goes along the edge. Which measure is that?", ask=ASK(ch, ai, "The fence goes round the outside, so it is as long as the perimeter. Area is for covering the inside.")),
            B("The perimeter: %d plus %d is %d, and double is %d metres." % (l, b, l + b, P), W("l1", "%d + %d = %d" % (l, b, l + b)), W("l2", "2 × %d = %d" % (l + b, P))),
            B("Each metre costs %d rupees. %s" % (rate, words), *W_lines("m", lines)),
            B("So the fencing costs %s rupees." % inr(ans), ANS("a", "Cost = %s" % RS(ans)), MARK("a", RS(ans))),
            B("Going round the edge uses the perimeter. Then multiply by the cost of one metre."),
        ]
        steps = [("The fence is the perimeter.", "2 × (%d + %d) = %d" % (l, b, P)), ("Multiply by the cost of 1 m.", "%d × %d = %d" % (P, rate, ans)), ("The cost is %s." % RS(ans), None)]
        hints = ["The fence goes all the way round the plot.", "Find the perimeter, then multiply by the cost of one metre.",
                 "A similar one: a 10 m by 5 m plot has perimeter 30 m. At ₹4 a metre, fencing costs ₹120."]
        qtype = "cost_fence"
    else:
        rate = r.choice([2, 3, 4, 5, 6, 8, 10])
        A = l * b
        ans = A * rate
        text = pick(("cc", i), [
            "A rectangular room is {l} m long and {b} m wide. Tiling the floor costs ₹{c} for each square metre. What is the cost of tiling the whole floor?",
            "A rectangular wall is {l} m long and {b} m high. Painting it costs ₹{c} for each square metre. What does it cost to paint the wall?",
        ]).format(l=l, b=b, c=rate)
        check = sum(rate * b for _ in range(l))
        slips = [slip("2 × (%d + %d) × %d" % (l, b, rate), "That uses the perimeter: {sum}. Covering the whole surface uses the area.", RS),
                 slip("%d × %d" % (l, b), "That is the area in square metres: {sum}. Multiply it by ₹%d for each square metre." % rate, RS),
                 slip("(%d + %d) × %d" % (l, b, rate), "That adds the length and the breadth: {sum}. The area is length × breadth.", RS)]
        ch, ai = ask_order("cc%d" % i, "area", ["perimeter"])
        lines, words = mul_lines(l, b, "cc%d" % i)
        lines2, words2 = mul_lines(A, rate, "cd%d" % i) if A < 100 else (["%d × %d = %d" % (A, rate, ans)], "%d times %d is %d." % (A, rate, ans))
        beats = [
            B("A surface %d metres by %d metres is covered. It costs %d rupees for each square metre. What is the total cost?" % (l, b, rate),
              G("q", "Rectangle %d m by %d m. ₹%d per sq m. Cost = ?" % (l, b, rate)), FIG("f", rect(l, b, "m", inside="₹%d per sq m" % rate))),
            B("Covering the whole surface uses which measure?", ask=ASK(ch, ai, "Covering means filling the space inside, and the space inside is the area.")),
            B("The area: %s" % words, *W_lines("l", lines)),
            B("Each square metre costs %d rupees. %s" % (rate, words2), *W_lines("m", lines2)),
            B("So the total cost is %s rupees." % inr(ans), ANS("a", "Cost = %s" % RS(ans)), MARK("a", RS(ans))),
            B("Covering a surface uses the area. Then multiply by the cost of one square metre."),
        ]
        steps = [("The area.", "%d × %d = %d" % (l, b, A)), ("Multiply by the cost of 1 sq m.", "%d × %d = %d" % (A, rate, ans)), ("The cost is %s." % RS(ans), None)]
        hints = ["Covering the surface needs its area.", "Find length × breadth, then multiply by the cost of one square metre.",
                 "A similar one: a 5 m by 4 m floor has area 20 sq m. At ₹3 a square metre, it costs ₹60."]
        qtype = "cost_area"
    return item(qtype, "Medium" if i % 3 else "Hard", text, RS(ans), F(ans), F(check), "Yes! The total is %s." % RS(ans), slips, hints, steps, beats, board="geometry")


# ── 10. The fourth angle of a quadrilateral ──────────────────────────────────

def quad_angle(r, i):
    a, b, c = F(r.randint(60, 130)), F(r.randint(50, 125)), F(r.randint(45, 120))
    s = a + b + c
    x = 360 - s
    if x < 40 or x > 160 or x in (a, b, c):
        raise Bad("shape")
    check = next(F(v) for v in range(1, 361) if s + v == 360)
    text = pick(("qa", i), [
        "Three angles of a quadrilateral are {a}, {b} and {c}. What is the fourth angle?",
        "A field has four straight sides. Three of its corner angles are {a}, {b} and {c}. What is the fourth corner angle?",
        "In quadrilateral ABCD, angle A = {a}, angle B = {b} and angle C = {c}. What is angle D?",
    ]).format(a=deg(a), b=deg(b), c=deg(c))
    if abs(180 - s) in (0, x):
        s180 = check_sum(deg, x + 20, [a, b, c], 360, "Take %s away from 360 again." % fx(s))
    elif s > 180:
        s180 = slip("%s − 180" % fx(s), "That takes 180 away, the angle sum of a triangle: {sum}. A quadrilateral's angles add up to 360°, so take %s from 360." % fx(s), deg)
    else:
        s180 = slip("180 − %s" % fx(s), "That uses 180, the angle sum of a triangle: {sum}. A quadrilateral's angles add up to 360°.", deg)
    slips = [slip("%s + %s + %s" % (fx(a), fx(b), fx(c)), "That is the three angles added: {sum}. Take that away from 360°.", deg),
             s180,
             check_sum(deg, x + 10 if x + 10 != abs(180 - s) else x - 10, [a, b, c], 360, "Take %s away from 360 again." % fx(s))]
    if len({t[0] for t in slips} | {deg(x)}) != 4:
        raise Bad("dup")
    pts = [[0, 0], [10, 0], [8.5, 6], [1.5, 7]]
    fig = {"kind": "polygon", "points": pts, "corners": [deg(a), deg(b), deg(c), "?"]}
    final = {"kind": "polygon", "points": pts, "corners": [deg(a), deg(b), deg(c), deg(x)]}
    beats, got = missing_lesson(
        "qa%d" % i, "Quadrilateral: angles %s, %s, %s and ?" % (deg(a), deg(b), deg(c)), fig, 360, [a, b, c], "the fourth angle",
        "Angles of a quadrilateral = 360°", ("360°", ["180°", "90°"]),
        "A line from one corner to the opposite corner cuts a quadrilateral into two triangles. Each triangle's angles make 180, so together they make 360.",
        "Fourth angle = %s" % deg(x), final,
        "Look at the shape first. Four corners means 360. Three corners, a triangle, means 180.",
        "So for a quadrilateral: add the three angles you know, then take the total away from 360.",
        "A quadrilateral has four angles, and we know three of them.", equation=True)
    assert got == x
    return item("quad_angle", "Medium", text, deg(x), x, check, "Yes! %s + %s + %s + %s = 360." % (fx(a), fx(b), fx(c), fx(x)), slips,
                ["What do the four angles of a quadrilateral add up to?", "They make 360°. Add the three angles you know and take the total from 360°.",
                 "A similar one: angles 90°, 80° and 100° make 270°, so the fourth angle is 360° − 270° = 90°."],
                [("The angles of a quadrilateral add up to 360°.", None), ("Add the three angles we know.", "%s + %s + %s = %s" % (fx(a), fx(b), fx(c), fx(s))),
                 ("Take this away from 360°.", "360 − %s = %s" % (fx(s), fx(x))), ("The fourth angle is %s." % deg(x), None)],
                beats, board="flow", lesson_check={"variable": "x", "value": fx(x)})


# ── 11. Square tiles on a floor ──────────────────────────────────────────────

def tiles(r, i):
    t = r.choice([20, 25, 50])
    per_m = 100 // t
    lm, bm = r.randint(2, 8), r.randint(2, 6)
    if lm <= bm:
        raise Bad("shape")
    along, across = lm * per_m, bm * per_m
    n = along * across
    text = pick(("tl", i), [
        "A rectangular floor is {l} m long and {b} m wide. It is covered with square tiles of side {t} cm, with no gaps. How many tiles are needed?",
        "A rectangular verandah {l} m long and {b} m wide is paved with square stones of side {t} cm. How many stones are used?",
    ]).format(l=lm, b=bm, t=t)
    check = (lm * 100 * bm * 100) // (t * t)
    slips = [slip("%d × %d" % (lm, bm), "That is the floor's area in square metres: {sum}. Each tile is much smaller than a square metre.", str),
             slip("%d + %d" % (along, across), "That adds the tiles along the length and along the width: {sum}. Multiply them: rows × tiles in a row.", str),
             slip("2 × (%d + %d)" % (along, across), "That goes round the edge, as for a perimeter: {sum}. The whole floor is covered, so multiply: rows × tiles in a row.", str)]
    if len({s[0] for s in slips} | {str(n)}) != 4:
        raise Bad("dup")
    ch, ai = ask_order("tl%d" % i, "%d tiles" % per_m, ["%d tiles" % t, "1 tile"])
    beats = [
        B("A floor %d metres long and %d metres wide is covered with square tiles of side %d centimetres. How many tiles?" % (lm, bm, t),
          G("q", "Floor %d m by %d m. Tiles %d cm by %d cm. How many?" % (lm, bm, t, t)),
          FIG("f", {"kind": "rectangle", "length": "%d m" % lm, "breadth": "%d m" % bm, "proportion": prop(lm, bm), "note": "Square tiles of side %d cm" % t})),
        B("First make the units the same. 1 metre is 100 centimetres. How many tiles fit along 1 metre?", W("u", "1 m = 100 cm", label=True),
          ask=ASK(ch, ai, "Each tile is %d centimetres. 100 divided by %d tells how many fit in a metre." % (t, t))),
        B("100 divided by %d is %d tiles in each metre." % (t, per_m), W("l1", "100 ÷ %d = %d" % (t, per_m))),
        B("Along the %d metre length: %d times %d is %d tiles." % (lm, lm, per_m, along), W("l2", "%d × %d = %d" % (lm, per_m, along))),
        B("Across the %d metre width: %d times %d is %d tiles." % (bm, bm, per_m, across), W("l3", "%d × %d = %d" % (bm, per_m, across))),
        B("So there are %d rows with %d tiles in each row. %d times %d is %d." % (across, along, along, across, n), W("l4", "%d × %d = %d" % (along, across, n))),
        B("So %d tiles are needed." % n, ANS("a", "%d tiles" % n), MARK("a", "%d" % n)),
        B("Change metres to centimetres first, then count rows and tiles in a row."),
    ]
    return item("tiles", "Hard", text, str(n), F(n), F(check), "Yes! %d rows of %d tiles." % (across, along), slips,
                ["Change the floor's length and width into centimetres, or find how many tiles fit in 1 m.",
                 "Count the tiles along the length and across the width, then multiply.",
                 "A similar one: a 2 m by 1 m floor with 50 cm tiles: 4 along, 2 across, so 8 tiles."],
                [("Tiles in 1 m.", "100 ÷ %d = %d" % (t, per_m)), ("Tiles along the length and the width.", "%d × %d = %d" % (lm, per_m, along)),
                 ("Tiles across the width.", "%d × %d = %d" % (bm, per_m, across)), ("Total tiles.", "%d × %d = %d" % (along, across, n))],
                beats, board="geometry")


def build():
    out = []
    out += generate("rect_area", 6, rect_area, NODE)
    out += generate("rect_perim", 6, rect_perim, NODE)
    out += generate("sq_perim_area", 6, sq_perim_area, NODE)
    out += generate("rect_back", 7, rect_back, NODE)
    out += generate("wire", 6, wire, NODE)
    out += generate("equal_perim", 6, equal_perim, NODE)
    out += generate("cut_join", 6, cut_join, NODE)
    out += generate("k_times", 6, k_times, NODE)
    out += generate("cost", 6, cost, NODE)
    out += generate("quad_angle", 5, quad_angle, NODE)
    out += generate("tiles", 5, tiles, NODE)
    return out
