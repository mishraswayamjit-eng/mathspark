"""Grade 4 Circle (gr4_circle): new questions on the types the Grade 4 papers ask (radius and
diameter, circumference and area with pi = 22/7, back from the circumference, wheels, laps of a
track, semicircles, circles packed in a rectangle). Pi is always 22/7 and is stated in the
question. Each template computes its answer two ways (see g4c_lib.item).
"""
from fractions import Fraction as F

from g4c_lib import (ANS, ASK, B, Bad, FIG, G, MARK, NOTE, STRIKE, W, PI, ask_order, check_it, from_text, fx, generate, item, pick, slip)

NODE = "gr4_circle"
UNIT_WORD = {"cm": "centimetres", "m": "metres"}
USE = " (Use π = 22/7)"


def L(v, u):
    return "%s %s" % (fx(v), u)


def SQ(v, u):
    return "%s sq %s" % (fx(v), u)


def times22(q, prefix):
    """22 × q in easy steps: (board ops, words)."""
    c = 22 * q
    if q <= 10:
        return [W(prefix + "0", "22 × %d = %d" % (q, c))], "22 times %d is %d." % (q, c)
    return ([W(prefix + "0", "20 × %d = %d" % (q, 20 * q)), W(prefix + "1", "2 × %d = %d" % (q, 2 * q)), W(prefix + "2", "%d + %d = %d" % (20 * q, 2 * q, c))],
            "20 times %d is %d, and 2 times %d is %d. Together, %d." % (q, 20 * q, q, 2 * q, c))


def circ_of_d(d, prefix):
    """Ops and words for 22/7 × d (d a multiple of 7)."""
    q = d // 7
    ops, words = times22(q, prefix + "m")
    return ([W(prefix + "a", "22/7 × %d" % d), STRIKE(prefix + "a", "7"), W(prefix + "b", "%d ÷ 7 = %d" % (d, q))] + ops,
            "Now 22 over 7, times %d. Let the 7 divide first: %d divided by 7 is %d. %s" % (d, d, q, words))


# ── 1. Radius and diameter ───────────────────────────────────────────────────

def r_d(r, i):
    mode = ["to_r", "to_d", "square", "coins"][i % 4]
    u = "cm"
    if mode == "to_r":
        d = 2 * r.randint(6, 45)
        rad = d // 2
        text = pick(("rd", i), ["The diameter of a round clock face is {d} cm. What is its radius?",
                                "A circular rangoli has a diameter of {d} cm. How long is its radius?"]).format(d=d)
        ans, check = F(rad), F(d, 2)
        show = lambda v: L(v, u)
        slips = [slip("2 × %d" % d, "That doubles the diameter: {sum}. The radius is half of the diameter.", show),
                 from_text(show(d), "%d cm is the diameter itself. The radius is half of it." % d),
                 slip("%d ÷ 4" % d, "That halves the diameter twice: {sum}. Halve it just once: 2 radii make one diameter.", show) if d % 4 == 0
                 else check_it(show(rad + 1), "Check it: 2 × %d = %d, not %d. 2 radii make one diameter." % (rad + 1, 2 * (rad + 1), d))]
        ch, ai = ask_order("rd%d" % i, "half of %d" % d, ["twice %d" % d, "%d itself" % d])
        beats = [
            B("The diameter is %d centimetres. What is the radius?" % d, G("q", "Circle: diameter %d cm. Radius = ?" % d),
              FIG("f", {"kind": "circle", "diameter": "%d cm" % d, "highlight": ["diameter"], "note": "Radius = ?"})),
            B("The diameter goes right across the circle through the centre. The radius goes from the centre to the edge. So the radius is what?",
              ask=ASK(ch, ai, "Two radii, end to end through the centre, make one diameter. So the radius is half of it.")),
            B("Half of %d is %d." % (d, rad), W("l1", "%d ÷ 2 = %d" % (d, rad))),
            B("So the radius is %d centimetres." % rad, ANS("a", "Radius = %d cm" % rad), MARK("a", "%d" % rad)),
            B("Check: 2 radii of %d make %d, the diameter." % (rad, d), W("c", "2 × %d = %d" % (rad, d))),
            B("Diameter to radius: halve it. Radius to diameter: double it."),
        ]
        steps = [("The radius is half of the diameter.", "%d ÷ 2 = %d" % (d, rad)), ("The radius is %d cm." % rad, None)]
        hints = ["The diameter goes right across through the centre.", "The radius is half of the diameter.", "A similar one: diameter 30 cm, radius 15 cm."]
        qtype, diff = "radius", "Easy"
    elif mode == "to_d":
        rad = r.randint(6, 45)
        d = 2 * rad
        text = pick(("dr", i), ["The radius of a round table top is {r} cm. What is the length of the longest straight line that can be drawn across it?",
                                "A circle has a radius of {r} cm. What is its diameter?"]).format(r=rad)
        ans, check = F(d), F(rad + rad)
        show = lambda v: L(v, u)
        slips = [slip("%d ÷ 2" % rad, "That halves the radius: {sum}. The diameter is twice the radius.", show) if rad % 2 == 0
                 else slip("%d + 2" % rad, "That adds 2 to the radius: {sum}. The diameter is 2 times the radius, not 2 more.", show),
                 from_text(show(rad), "%d cm is the radius. The longest line across a circle is the diameter, two radii." % rad),
                 slip("4 × %d" % rad, "That doubles twice: {sum}. The diameter is just 2 radii.", show)]
        ch, ai = ask_order("dr%d" % i, "the diameter", ["the radius"])
        beats = [
            B("The radius is %d centimetres. We want the longest line straight across the circle." % rad, G("q", "Circle: radius %d cm. Diameter = ?" % rad),
              FIG("f", {"kind": "circle", "radius": "%d cm" % rad, "note": "Longest line across = ?"})),
            B("The longest straight line across a circle goes through the centre. What is it called?",
              ask=ASK(ch, ai, "A line through the centre from edge to edge is the diameter. It is longer than any other line across.")),
            B("The diameter is 2 radii. 2 times %d is %d." % (rad, d), W("l1", "2 × %d = %d" % (rad, d))),
            B("So the diameter is %d centimetres." % d, ANS("a", "Diameter = %d cm" % d), MARK("a", "%d" % d)),
            B("Check: half of %d is %d, the radius we were given." % (d, rad), W("c", "%d ÷ 2 = %d" % (d, rad))),
            B("The radius reaches only from the centre to the edge. The diameter goes all the way across."),
        ]
        steps = [("The diameter is twice the radius.", "2 × %d = %d" % (rad, d)), ("The diameter is %d cm." % d, None)]
        hints = ["The longest line across a circle passes through its centre.", "That line is the diameter, which is twice the radius.",
                 "A similar one: radius 9 cm gives diameter 18 cm."]
        qtype, diff = "diameter", "Easy"
    elif mode == "square":
        rad = r.randint(3, 25)
        side = 2 * rad
        P = 4 * side
        text = pick(("sqc", i), ["A circle of radius {r} cm fits exactly inside a square, touching all four sides. What is the perimeter of the square?",
                                 "A round cake of radius {r} cm just fits in a square box, touching all four sides. What is the perimeter of the bottom of the box?"]).format(r=rad)
        ans, check = F(P), F(8 * rad)
        show = lambda v: L(v, u)
        slips = [slip("4 × %d" % rad, "That uses the radius as the side of the square: {sum}. The side is the diameter.", show),
                 slip("2 × %d" % rad, "That is one side, the diameter: {sum}. The perimeter is 4 sides.", show),
                 slip("%d × %d" % (side, side), "That is side × side, which is an area: {sum}. The perimeter is 4 × side.", show)]
        ch, ai = ask_order("sqc%d" % i, "the diameter", ["the radius"])
        beats = [
            B("A circle of radius %d centimetres fits exactly inside a square, touching all four sides. What is the perimeter of the square?" % rad,
              G("q", "Circle of radius %d cm fits exactly inside a square." % rad), G("q2", "Perimeter of the square = ?"),
              FIG("f", {"kind": "circle", "radius": "%d cm" % rad, "note": "A square fits round it, touching. Perimeter of the square = ?"})),
            B("The circle touches opposite sides of the square. So the side of the square is as long as which part of the circle?",
              ask=ASK(ch, ai, "The circle stretches right across the square, from one side to the other. Right across a circle is its diameter.")),
            B("The side equals the diameter. 2 times %d is %d centimetres." % (rad, side), W("l1", "2 × %d = %d" % (rad, side)), NOTE("l1", "%d" % side, "side of square")),
            B("A square has 4 equal sides. 4 times %d is %d." % (side, P), W("l2", "4 × %d = %d" % (side, P))),
            B("The perimeter of the square is %d centimetres." % P, ANS("a", "Perimeter = %d cm" % P), MARK("a", "%d" % P)),
            B("Two steps: radius to diameter gives the side, then 4 sides give the perimeter."),
        ]
        steps = [("The side of the square is the circle's diameter.", "2 × %d = %d" % (rad, side)), ("Perimeter = 4 × side.", "4 × %d = %d" % (side, P))]
        hints = ["The circle touches opposite sides, so its diameter fits exactly across the square.", "Side = diameter. Then perimeter = 4 × side.",
                 "A similar one: radius 5 cm gives a side of 10 cm and a perimeter of 40 cm."]
        qtype, diff = "circle_in_square", "Medium"
    else:
        a, b = r.randint(3, 15), r.randint(3, 15)
        if a == b:
            raise Bad("same")
        ans = a + b
        text = pick(("cn", i), ["Two round coins lie flat on a table and touch each other. Their radii are {a} cm and {b} cm. How far apart are their centres?",
                                "Two circular plates touch each other on a table. One has a radius of {a} cm and the other {b} cm. What is the distance between their centres?"]).format(a=a, b=b)
        check = F(2 * a + 2 * b, 2)
        show = lambda v: L(v, u)
        slips = [slip("2 × %d + 2 × %d" % (a, b), "That adds the two diameters: {sum}. From centre to centre is one radius of each.", show),
                 slip("%d − %d" % (max(a, b), min(a, b)), "That subtracts: {sum}. The two radii lie end to end, so add them.", show),
                 slip("2 × %d + %d" % (a, b), "That uses one diameter and one radius: {sum}. From each centre to the touching point is just the radius.", show)]
        if len({s[0] for s in slips} | {L(ans, u)}) != 4:
            raise Bad("dup")
        ch, ai = ask_order("cn%d" % i, "%d + %d" % (a, b), ["%d − %d" % (max(a, b), min(a, b)), "2 × (%d + %d)" % (a, b)])
        beats = [
            B("Two circles touch. Their radii are %d and %d centimetres. How far apart are their centres?" % (a, b),
              G("q", "Touching circles, radii %d cm and %d cm." % (a, b)), G("q2", "Centre to centre = ?")),
            B("From the first centre to the touching point is one radius. From the touching point to the second centre is the other radius.",
              W("r", "centre to centre = radius + radius", label=True)),
            B("So which sum gives the distance?", ask=ASK(ch, ai, "The two radii lie end to end along one straight line, so we add them.")),
            B("%d plus %d is %d." % (a, b, ans), W("l1", "%d + %d = %d" % (a, b, ans))),
            B("The centres are %d centimetres apart." % ans, ANS("a", "Distance = %d cm" % ans), MARK("a", "%d" % ans)),
            B("When circles touch, the line between the centres passes through the touching point: add the radii."),
        ]
        steps = [("The line between the centres is one radius of each circle.", "%d + %d = %d" % (a, b, ans)), ("The centres are %d cm apart." % ans, None)]
        hints = ["Draw the line from one centre to the other. It passes through the point where the circles touch.",
                 "That line is made of one radius of each circle.", "A similar one: radii 4 cm and 6 cm give 10 cm between the centres."]
        qtype, diff = "touching", "Medium"
    return item(qtype, diff, text, L(ans, u), ans, check, "Yes! That is %s." % L(ans, u), slips, hints, steps, beats, board="geometry")


# ── 2. Circumference from radius or diameter ─────────────────────────────────

def circumference(r, i):
    given_r = i % 2 == 0
    name, u, qmax = pick(("cf", i), [("a circle", "cm", 15), ("a round pond", "m", 6), ("a circular garden bed", "m", 3),
                                      ("a bangle", "cm", 1), ("a round rangoli", "cm", 8), ("a circle", "m", 15)])
    q = r.randint(1, qmax)
    if given_r:
        rad = 7 * q
        d = 2 * rad
    else:
        d = 14 * q if i % 4 == 1 else 7 * q
        rad = F(d, 2)
    C = PI * d
    if C.denominator != 1:
        raise Bad("not whole")
    C = int(C)
    check = 2 * PI * F(rad)
    what = "radius %s" % L(rad, u) if given_r else "diameter %s" % L(d, u)
    text = "What is the circumference of a circle whose %s?%s" % (what.replace("radius ", "radius is ").replace("diameter ", "diameter is "), USE) if name == "a circle" else \
        "What is the distance all the way round %s with %s?%s" % (name, what, USE)
    half = F(C, 2)
    show = lambda v: L(v, u)
    assert L(d, u) != L(half, u)
    slips = [slip("22/7 × %s" % fx(rad), "That uses the radius, %s, as the diameter: {sum}. The diameter is twice the radius." % L(rad, u), show) if given_r else
             slip("2 × 22/7 × %d" % d, "That uses the rule with 2, which is for the radius: {sum}. With the diameter, circumference = 22/7 × diameter.", show),
             slip("22/7 × %s × %s" % (fx(rad), fx(rad)), "That multiplies by the radius twice, which gives the area: {sum}. The distance round is 22/7 × diameter.", show)
             if (PI * F(rad) * F(rad)).denominator == 1 else
             check_it(show(C + 22), "Check it: %d ÷ 22 × 7 = %d, so that is the distance round a circle of diameter %d, not %d." % (C + 22, (C + 22) // 22 * 7, (C + 22) // 22 * 7, d)),
             slip("2 × %s" % fx(rad), "That is the diameter: {sum}. The circumference is a bit more than 3 times the diameter.", show) if given_r else
             from_text(show(d), "%s is the diameter itself. The circumference is a bit more than 3 times the diameter." % L(d, u))]
    if len({s[0] for s in slips} | {L(C, u)}) != 4:
        raise Bad("dup")
    w = UNIT_WORD[u]
    fig = {"kind": "circle", "highlight": ["edge"], "note": "Circumference = ?"}
    fig.update({"radius": L(rad, u)} if given_r else {"diameter": L(d, u)})
    ops, words = circ_of_d(d, "l3")
    beats = [B("Find the distance round a circle with %s %s. Use 22 over 7 for pi." % (("radius %s" % fx(rad)) if given_r else ("diameter %s" % fx(d)), w),
               G("q", "Circle: %s. Circumference = ? (π = 22/7)" % what), FIG("f", fig)),
             B("The circumference is the distance round the circle. It is pi times the diameter.", W("l1", "Circumference = π × diameter", label=True))]
    if given_r:
        ch, ai = ask_order("cf%d" % i, L(d, u), [L(rad, u), L(F(rad, 2), u) if rad % 2 == 0 else L(rad + 7, u)])
        beats += [B("We are given the radius, %s. So what is the diameter?" % fx(rad), ask=ASK(ch, ai, "The diameter is two radii, end to end. So we double %s." % fx(rad))),
                  B("Double %s is %d. Careful not to skip this: pi times the radius alone gives only half of the way round." % (fx(rad), d), W("l2", "2 × %s = %d" % (fx(rad), d)))]
    else:
        ch, ai = ask_order("cf%d" % i, "22/7 × %d" % d, ["22/7 × %d × %d" % (d, d), "2 × 22/7 × %d" % d])
        beats += [B("We are given the diameter, %d. Which sum gives the circumference?" % d, ask=ASK(ch, ai, "Circumference is pi times the diameter, used once. The rule with 2 is for the radius."))]
    beats += [B(words, *ops),
              B("The circumference is %d %s." % (C, w), ANS("a", "Circumference = %s" % L(C, u)), MARK("a", "%d" % C)),
              B("Does it look sensible? Going round is a bit more than 3 times the diameter. 3 times %d is %d, so %d fits." % (d, 3 * d, C), W("c", "3 × %d = %d" % (d, 3 * d)))]
    steps = ([("The diameter is twice the radius.", "2 × %s = %d" % (fx(rad), d))] if given_r else []) + \
        [("Circumference = 22/7 × diameter.", "22/7 × %d = %d" % (d, C)), ("The circumference is %s." % L(C, u), None)]
    return item("circumference", "Easy" if (not given_r and i % 4 == 3) else "Medium", text, L(C, u), F(C), check, "Yes! 22/7 × %d = %d." % (d, C), slips,
                ["The circumference is the distance round the circle.", "Circumference = 22/7 × diameter, and the diameter is twice the radius.",
                 "A similar one: radius 7 cm, diameter 14 cm, circumference 22/7 × 14 = 44 cm."],
                steps, beats, board="geometry")


# ── 3. Back from the circumference: radius or diameter ───────────────────────

def back(r, i):
    want_r = i % 3 != 2
    p = r.randint(1, 20)
    d = 7 * p * (2 if want_r and p % 2 else 1)
    p = d // 7
    C = 22 * p
    rad = F(d, 2)
    story, u = pick(("bk", i), [("The circumference of a circle is {C} {u}. What is its {w}?{use}", "cm"),
                                ("A circular running track is {C} {u} long all the way round. What is its {w}?{use}", "m"),
                                ("A wire {C} {u} long is bent into a circle with nothing left over. What is the {w} of the circle?{use}", "cm"),
                                ("The circumference of a circle is {C} {u}. What is its {w}?{use}", "m")])
    ans = rad if want_r else F(d)
    check = F(C) / PI / (2 if want_r else 1)
    wname = "radius" if want_r else "diameter"
    text = story.format(C=C, u=u, w=wname, use=USE)
    show = lambda v: L(v, u)
    if want_r:
        slips = [slip("%d ÷ 22 × 7" % C, "That is the diameter: {sum}. The radius is half of it.", show),
                 slip("%d ÷ 2" % C, "That just halves the circumference: {sum}. First share it into 22 parts, then take 7 of them for the diameter.", show),
                 slip("2 × %d" % d, "That doubles the diameter instead of halving it: {sum}. The radius is half of the diameter.", show)]
    else:
        slips = [slip("%d ÷ 22 × 7 ÷ 2" % C, "That is the radius: {sum}. The question asks for the diameter, twice the radius.", show),
                 slip("%d ÷ 2" % C, "That just halves the circumference: {sum}. First share it into 22 parts, then take 7 of them.", show),
                 slip("%d ÷ 22 × 14" % C, "That takes 14 of the 22 parts: {sum}. The diameter is 7 of the 22 parts.", show)]
    if len({s[0] for s in slips} | {L(ans, u)}) != 4:
        raise Bad("dup")
    w = UNIT_WORD[u]
    ch, ai = ask_order("bk%d" % i, "%d ÷ 22" % C, ["%d ÷ 7" % C, "%d × 22" % C])
    beats = [B("The circumference is %d %s. We want the %s. Use 22 over 7 for pi." % (C, w, wname),
               G("q", "Circle: circumference = %d %s. %s = ? (π = 22/7)" % (C, u, wname.capitalize())),
               FIG("f", {"kind": "circle", "highlight": ["edge"], "note": "Circumference = %d %s" % (C, u), "radius": "?"})),
             B("The circumference is 22 over 7 times the diameter. Think of it in parts: if the diameter is 7 parts, the circumference is 22 of the same parts.",
               W("l1", "circumference: 22 parts.  diameter: 7 parts.", label=True)),
             B("The circumference, %d, is 22 parts. So how big is one part?" % C, ask=ASK(ch, ai, "22 equal parts make %d. To find one part, share %d into 22." % (C, C))),
             B("%d divided by 22 is %d. One part is %d %s." % (C, p, p, w), W("l2", "%d ÷ 22 = %d" % (C, p))),
             B("The diameter is 7 parts. 7 times %d is %d %s." % (p, d, w), W("l3", "7 × %d = %d" % (p, d)), NOTE("l3", "%d" % d, "diameter"))]
    if want_r:
        beats += [B("Stop! Is %d our answer? The question asks for the radius, and %d is the diameter." % (d, d), MARK("q", "Radius", "box")),
                  B("The radius is half the diameter. Half of %d is %s." % (d, fx(rad)), W("l4", "%d ÷ 2 = %s" % (d, fx(rad))))]
    beats += [B("The %s is %s %s." % (wname, fx(ans), w), ANS("a", "%s = %s" % (wname.capitalize(), L(ans, u))), MARK("a", fx(ans))),
              B("Check: the diameter is %d. %d divided by 7 is %d, and 22 times %d is %d. It fits." % (d, d, p, p, C), W("c", "22/7 × %d = %d" % (d, C)))]
    steps = [("If the diameter is 7 parts, the circumference is 22 parts.", "%d ÷ 22 = %d" % (C, p)), ("The diameter is 7 parts.", "7 × %d = %d" % (p, d))] + \
        ([("The radius is half of it.", "%d ÷ 2 = %s" % (d, fx(rad)))] if want_r else [])
    return item("back_" + wname, "Medium" if not want_r else "Hard", text, L(ans, u), ans, check, "Yes! The diameter is %d, so 22/7 × %d = %d." % (d, d, C), slips,
                ["Circumference = 22/7 × diameter.", "Share the circumference into 22 equal parts; the diameter is 7 of them.",
                 "A similar one: circumference 88 cm. 88 ÷ 22 = 4, so the diameter is 7 × 4 = 28 cm and the radius 14 cm."],
                steps, beats, board="geometry")


# ── 4. Area from the radius ──────────────────────────────────────────────────

def area(r, i):
    rad = 7 * r.randint(1, 5)
    story, u = pick(("ar", i), [("A circle has a radius of {r} {u}. What is the area inside it?{use}", "cm"),
                                ("A round table top has a radius of {r} {u}. What is its area?{use}", "cm"),
                                ("A circular lawn has a radius of {r} {u}. How much ground does it cover?{use}", "m")])
    q = rad // 7
    m = 22 * q
    A = m * rad
    check = PI * rad * rad
    text = story.format(r=rad, u=u, use=USE)
    show = lambda v: SQ(v, u)
    slips = [slip("2 × 22/7 × %d" % rad, "That is 2 × 22/7 × radius, the distance round: {sum}. The area uses the radius twice and has no 2.", show),
             slip("22/7 × %d" % rad, "That uses the radius only once: {sum}. Area = 22/7 × radius × radius.", show),
             slip("22/7 × %d × %d" % (2 * rad, 2 * rad), "That uses the diameter in place of the radius: {sum}. Area uses the radius twice.", show)]
    w = UNIT_WORD[u]
    ch, ai = ask_order("ar%d" % i, "22/7 × %d × %d" % (rad, rad), ["2 × 22/7 × %d" % rad, "22/7 × %d" % rad])
    ops, words = times22(q, "l4")
    mul_ops = [W("l5", "%d × %d = %d" % (m, rad, A))]
    beats = [B("Find the area of a circle with radius %d %s. Use 22 over 7 for pi." % (rad, w),
               G("q", "Circle: radius %d %s. Area = ? (π = 22/7)" % (rad, u)), FIG("f", {"kind": "circle", "radius": "%d %s" % (rad, u), "note": "Area = ?"})),
             B("The area is the space inside the circle. The rule is pi times the radius times the radius.", W("l1", "Area = π × radius × radius", label=True)),
             B("Which sum is that for our circle?", ask=ASK(ch, ai, "The rule with the 2 is for the distance round. For the space inside, the radius is used twice.")),
             B("22 over 7, times %d, times %d. The radius goes in twice, and there is no 2." % (rad, rad), W("l2", "22/7 × %d × %d" % (rad, rad))),
             B("Let the 7 divide one radius: %d divided by 7 is %d. %s" % (rad, q, words), STRIKE("l2", "/7"), W("l3", "%d ÷ 7 = %d" % (rad, q)), *ops),
             B("Then %d times the other radius, %d, is %d." % (m, rad, A), *mul_ops),
             B("The area is %d square %s." % (A, w), ANS("a", "Area = %s" % SQ(A, u)), MARK("a", "%d" % A)),
             B("Remember: radius times radius for area, and the answer is in square units.")]
    return item("area", "Medium" if rad <= 14 else "Hard", text, SQ(A, u), F(A), check, "Yes! 22/7 × %d × %d = %d." % (rad, rad, A), slips,
                ["Area of a circle = 22/7 × radius × radius.", "Cancel the 7 first: radius ÷ 7, then multiply by 22 and by the radius.",
                 "A similar one: radius 7 cm gives 22/7 × 7 × 7 = 154 sq cm."],
                [("Area = 22/7 × radius × radius.", "22/7 × %d × %d" % (rad, rad)), ("Cancel the 7.", "%d ÷ 7 = %d" % (rad, q)),
                 ("Multiply.", "22 × %d × %d = %d" % (q, rad, A)), ("The area is %s." % SQ(A, u), None)],
                beats, board="geometry")


# ── 5. Area from the circumference ───────────────────────────────────────────

def area_from_c(r, i):
    rad = 7 * [1, 2, 3, 1, 2, 4][i % 6]
    d = 2 * rad
    C = 22 * d // 7
    A = 22 * rad * rad // 7
    p = C // 22
    story, u = [("The circumference of a circle is {C} {u}. What is its area?{use}", "cm"),
                ("A round tray has a rim {C} {u} long. What is the area of the tray?{use}", "cm"),
                ("A circular pond has a path {C} {u} long all the way round its edge. What is the area of the pond?{use}", "m"),
                ("The circumference of a circle is {C} {u}. What is its area?{use}", "m")][i % 4]
    check = PI * (F(C) / PI / 2) ** 2
    text = story.format(C=C, u=u, use=USE)
    show = lambda v: SQ(v, u)
    assert C * rad != A
    slips = [slip("22/7 × %d × %d" % (d, d), "That uses the diameter as the radius: {sum}. The radius is half the diameter.", show),
             slip("%d × %d" % (C, rad), "That multiplies the circumference by the radius: {sum}. Area = 22/7 × radius × radius.", show),
             from_text(show(C), "%d is the circumference, the distance round. The area is the space inside." % C)]
    if len({s[0] for s in slips} | {SQ(A, u)}) != 4:
        raise Bad("dup")
    w = UNIT_WORD[u]
    q = rad // 7
    ch, ai = ask_order("afc%d" % i, "%d ÷ 22" % C, ["%d ÷ 7" % C, "%d × 22" % C])
    beats = [B("The circumference is %d %s. We want the area. Use 22 over 7 for pi." % (C, w),
               G("q", "Circle: circumference = %d %s. Area = ? (π = 22/7)" % (C, u)),
               FIG("f", {"kind": "circle", "highlight": ["edge"], "radius": "?", "note": "Circumference = %d %s" % (C, u)})),
             B("For the area we need the radius. If the diameter is 7 parts, the circumference is 22 parts.", W("l1", "circumference: 22 parts.  diameter: 7 parts.", label=True)),
             B("How big is one part?", ask=ASK(ch, ai, "The %d is 22 equal parts. Share it into 22." % C)),
             B("%d divided by 22 is %d. The diameter is 7 parts: 7 times %d is %d." % (C, p, p, d), W("l2", "%d ÷ 22 = %d" % (C, p)), W("l3", "7 × %d = %d" % (p, d))),
             B("The radius is half of %d, which is %d." % (d, rad), W("l4", "%d ÷ 2 = %d" % (d, rad))),
             B("Now the area: 22 over 7, times %d, times %d. %d divided by 7 is %d, and 22 times %d is %d." % (rad, rad, rad, q, q, 22 * q),
               W("l5", "22/7 × %d × %d" % (rad, rad)), W("l6", "%d ÷ 7 = %d" % (rad, q)), W("l7", "22 × %d = %d" % (q, 22 * q))),
             B("Then %d times %d is %d." % (22 * q, rad, A), W("l8", "%d × %d = %d" % (22 * q, rad, A))),
             B("The area is %d square %s." % (A, w), ANS("a", "Area = %s" % SQ(A, u)), MARK("a", "%d" % A)),
             B("From the circumference, get the radius first. Only then use radius times radius.")]
    return item("area_from_c", "Hard", text, SQ(A, u), F(A), check, "Yes! The radius is %d, so the area is %d." % (rad, A), slips,
                ["Find the radius first from the circumference.", "Circumference ÷ 22 × 7 gives the diameter; halve it for the radius. Then area = 22/7 × r × r.",
                 "A similar one: circumference 44 cm gives diameter 14 cm, radius 7 cm, area 154 sq cm."],
                [("The diameter from the circumference.", "%d ÷ 22 × 7 = %d" % (C, d)), ("The radius.", "%d ÷ 2 = %d" % (d, rad)),
                 ("The area.", "22/7 × %d × %d = %d" % (rad, rad, A))],
                beats, board="geometry")


# ── 6. Wheels ────────────────────────────────────────────────────────────────

def wheel(r, i):
    turns_q = i % 5 in (0, 2, 4)
    d = 7 * r.choice([2, 4, 6, 8, 10, 12])
    C = 22 * d // 7
    n = r.randint(3, 25)
    dist = n * C
    u = "cm"
    if turns_q:
        text = pick(("wh", i), ["A wheel has a diameter of {d} cm. How many complete turns will it make to cover {D} cm?{use}",
                                "The wheel of Ravi's cycle has a diameter of {d} cm. How many full turns does it make when the cycle goes {D} cm?{use}"]).format(d=d, D=dist, use=USE)
        ans, check = F(n), F(dist) / (PI * d)
        slips = [slip("%d ÷ %d" % (dist, C // 2), "That takes one turn as 22/7 × radius, 22/7 × %d = %d, only half the circumference: {sum}. One turn covers 22/7 × diameter." % (d // 2, C // 2), str),
                 slip("22/7 × %d" % d, "That is how far the wheel goes in one turn, in cm: {sum}. Divide the distance by it.", str),
                 check_it(str(n + 1), "Check it: %d × %d = %d, not %d." % (C, n + 1, C * (n + 1), dist))]
        if len({s[0] for s in slips} | {str(n)}) != 4:
            raise Bad("dup")
        ans_txt = str(n)
        ch, ai = ask_order("wh%d" % i, "its circumference", ["its diameter", "its radius"])
        ops, words = circ_of_d(d, "l2")
        beats = [B("A wheel has a diameter of %d centimetres. How many complete turns will it make to cover %d centimetres? Use 22 over 7 for pi." % (d, dist),
                   G("q", "Wheel: diameter %d cm. Turns to cover %d cm = ?" % (d, dist)), W("p", "π = 22/7", label=True),
                   FIG("f", {"kind": "circle", "diameter": "%d cm" % d, "highlight": ["edge"], "note": "How many full turns to cover %d cm?" % dist})),
                 B("Picture the wheel rolling. In one full turn, every bit of its rim touches the ground once. So how far does it move in one turn?",
                   ask=ASK(ch, ai, "In one turn the whole rim is laid out along the ground. The length of the rim is the circumference.")),
                 B("One turn moves the wheel forward by one circumference: 22 over 7, times %d." % d, W("l1", "one turn = circumference", label=True)),
                 B(words, *ops),
                 B("So each turn covers %d centimetres. Careful: %d is not the answer. It is the distance for one turn." % (C, C), NOTE("l2m0" if d // 7 <= 10 else "l2m2", "%d" % C, "one turn")),
                 B("How many %ds fit into %d? %d divided by %d is %d." % (C, dist, dist, C, n), W("l5", "%d ÷ %d = %d" % (dist, C, n))),
                 B("The wheel makes %d complete turns." % n, ANS("a", "%d turns" % n), MARK("a", "%d" % n)),
                 B("Check: %d turns of %d make %d." % (n, C, dist), W("c", "%d × %d = %d" % (n, C, dist))),
                 B("For rolling wheels: one turn is one circumference. Then divide the whole distance by that.")]
        steps = [("One turn covers the circumference.", "22/7 × %d = %d" % (d, C)), ("Divide the distance by it.", "%d ÷ %d = %d" % (dist, C, n)), ("%d turns." % n, None)]
        diff = "Hard"
    else:
        text = pick(("whd", i), ["A wheel of diameter {d} cm makes {n} complete turns. How far does it travel?{use}",
                                 "A garden roller has a diameter of {d} cm. How far does it move forward in {n} full turns?{use}"]).format(d=d, n=n, use=USE)
        ans, check = F(dist), F(n) * PI * d
        show = lambda v: L(v, u)
        assert (n * C) % 2 == 0
        slips = [slip("%d × %d" % (n, d), "That multiplies the diameter by the turns: {sum}. One turn covers the circumference.", show),
                 slip("22/7 × %d" % d, "That is one turn only: {sum}. Multiply by %d turns." % n, show),
                 slip("%d × %d ÷ 2" % (n, C), "That uses half a circumference for each turn: {sum}. One turn lays the whole rim on the ground.", show)]
        if len({s[0] for s in slips} | {L(dist, u)}) != 4:
            raise Bad("dup")
        ans_txt = L(dist, u)
        ch, ai = ask_order("whd%d" % i, "its circumference", ["its diameter", "its radius"])
        ops, words = circ_of_d(d, "l2")
        beats = [B("A wheel of diameter %d centimetres makes %d full turns. How far does it travel? Use 22 over 7 for pi." % (d, n),
                   G("q", "Wheel: diameter %d cm, %d turns. Distance = ?" % (d, n)), W("p", "π = 22/7", label=True),
                   FIG("f", {"kind": "circle", "diameter": "%d cm" % d, "highlight": ["edge"], "note": "%d full turns = ?" % n})),
                 B("In one full turn, how far does the wheel move forward?", ask=ASK(ch, ai, "In one turn the whole rim is laid out along the ground, so the wheel moves one circumference.")),
                 B("One turn is one circumference: 22 over 7, times %d." % d, W("l1", "one turn = circumference", label=True)),
                 B(words, *ops),
                 B("Don't stop at one turn! %d turns: %d times %d is %d." % (n, n, C, dist), W("l5", "%d × %d = %d" % (n, C, dist))),
                 B("The wheel travels %d centimetres." % dist, ANS("a", "Distance = %s" % L(dist, u)), MARK("a", "%d" % dist)),
                 B("One turn is one circumference. Then multiply by the number of turns.")]
        steps = [("One turn covers the circumference.", "22/7 × %d = %d" % (d, C)), ("Multiply by the turns.", "%d × %d = %d" % (n, C, dist)), ("It travels %s." % L(dist, u), None)]
        diff = "Medium"
    return item("wheel_turns" if turns_q else "wheel_distance", diff, text, ans_txt, ans, check, "Yes! One turn is %d cm." % C, slips,
                ["In one turn a wheel moves forward by its circumference.", "Circumference = 22/7 × diameter.",
                 "A similar one: diameter 28 cm gives 88 cm a turn, so 5 turns cover 440 cm."],
                steps, beats, board="geometry")


# ── 7. Laps of a circular track ──────────────────────────────────────────────

def laps(r, i):
    rad = 7 * r.choice([2, 3, 5, 6, 10, 15])
    d = 2 * rad
    C = 22 * d // 7
    k = r.randint(2, 6)
    ans = k * C
    u = "m"
    who = pick(("lp", i), ["Anu", "Dev", "Farah", "Rohan"])
    text = "%s runs %d laps of a circular track of radius %d m. How far does %s run?%s" % (who, k, rad, "she" if who in ("Anu", "Farah") else "he", USE)
    check = k * 2 * PI * rad
    show = lambda v: L(v, u)
    slips = [slip("22/7 × %d" % d, "That is one lap: {sum}. %s runs %d laps." % (who, k), show),
             slip("%d × 22/7 × %d" % (k, rad), "That uses the radius in place of the diameter: {sum}. One lap is 22/7 × diameter.", show),
             slip("%d × %d" % (k, d), "That multiplies the diameter by the laps: {sum}. One lap is the circumference.", show)]
    ch, ai = ask_order("lp%d" % i, "the circumference", ["the area", "the diameter"])
    ops, words = circ_of_d(d, "l3")
    last = "l3m0" if d // 7 <= 10 else "l3m2"
    beats = [B("A circular track has a radius of %d metres. How far does a runner go in %d laps? Use 22 over 7 for pi." % (rad, k),
               G("q", "Track: radius %d m. Distance in %d laps = ? (π = 22/7)" % (rad, k)),
               FIG("f", {"kind": "circle", "radius": "%d m" % rad, "highlight": ["edge"], "note": "One lap is once round the track. %d laps = ?" % k})),
             B("One lap is once round the track. Which measure of a circle is that?", ask=ASK(ch, ai, "The runner goes round the edge of the circle. The distance round the edge is the circumference.")),
             B("One lap is pi times the diameter. The diameter is double the radius: 2 times %d is %d." % (rad, d), W("l1", "Circumference = π × diameter", label=True), W("l2", "2 × %d = %d" % (rad, d))),
             B(words, *ops),
             B("So one lap is %d metres." % C, NOTE(last, "%d" % C, "one lap")),
             B("Don't stop at one lap! %d laps: %d times %d is %d." % (k, k, C, ans), W("l6", "%d × %d = %d" % (k, C, ans))),
             B("The runner goes %d metres." % ans, ANS("a", "%d laps = %d m" % (k, ans)), MARK("a", "%d m" % ans)),
             B("Always read to the end of the question. First one lap, then as many laps as it asks for.")]
    return item("laps", "Medium", text, L(ans, u), F(ans), check, "Yes! One lap is %d m." % C, slips,
                ["One lap is the circumference of the track.", "Find 22/7 × diameter, then multiply by the laps.",
                 "A similar one: radius 35 m, one lap 220 m, so 3 laps are 660 m."],
                [("The diameter.", "2 × %d = %d" % (rad, d)), ("One lap.", "22/7 × %d = %d" % (d, C)), ("All the laps.", "%d × %d = %d" % (k, C, ans))],
                beats, board="geometry")


# ── 8. Perimeter of a semicircle ─────────────────────────────────────────────

def semicircle(r, i):
    story, u, kmax = [("What is the perimeter of a semicircle whose diameter is {d} {u}?{use}", "cm", 8),
                      ("A protractor is a semicircle of diameter {d} {u}. What is the length of its whole edge, curved part and straight part together?{use}", "cm", 1),
                      ("A flower bed is in the shape of a semicircle with diameter {d} {u}. How long a fence is needed to go all the way round it?{use}", "m", 3),
                      ("Find the perimeter of a semicircle with diameter {d} {u}.{use}", "m", 8)][i % 4]
    d = 14 * r.randint(1, kmax)
    C = 22 * d // 7
    curve = C // 2
    P = curve + d
    text = story.format(d=d, u=u, use=USE)
    check = PI * d / 2 + d
    show = lambda v: L(v, u)
    slips = [slip("22/7 × %d ÷ 2" % d, "That is only the curved edge: {sum}. The straight edge, the diameter, is part of the perimeter too.", show),
             slip("22/7 × %d" % d, "That is the circumference of the whole circle: {sum}. A semicircle has half of it, plus the diameter.", show),
             slip("22/7 × %d + %d" % (d, d), "That takes the whole circle's curve: {sum}. Only half of it belongs to the semicircle.", show)]
    w = UNIT_WORD[u]
    ch, ai = ask_order("sc%d" % i, "a curved edge and a straight edge", ["a curved edge only"])
    q = d // 7
    beats = [B("Find the perimeter of a semicircle with diameter %d %s. Use 22 over 7 for pi." % (d, w),
               G("q", "Semicircle: diameter %d %s. Perimeter = ? (π = 22/7)" % (d, u)),
               FIG("f", {"kind": "circle", "diameter": "%d %s" % (d, u), "note": "Cut along the diameter. Perimeter of one half = ?"})),
             B("A semicircle is half a circle, like half a roti. Walk all the way round its edge. What kinds of edge do you walk along?",
               ask=ASK(ch, ai, "Half a roti has a round side and a flat side where it was cut. The perimeter goes along both.")),
             B("A curved edge and a straight edge. People often forget the straight edge.", W("l1", "Perimeter = curved edge + straight edge", label=True)),
             B("The curved edge is half of the whole circle's circumference. The whole circle: %d divided by 7 is %d, and 22 times %d is %d." % (d, q, q, C),
               W("l2a", "%d ÷ 7 = %d" % (d, q)), W("l2b", "22 × %d = %d" % (q, C)), W("l2", "22/7 × %d = %d" % (d, C))),
             B("Half of %d is %d. So the curved edge is %d %s." % (C, curve, curve, w), W("l3", "%d ÷ 2 = %d" % (C, curve))),
             B("The straight edge is the diameter itself: %d %s." % (d, w), NOTE("l1", "straight edge", "%d %s" % (d, u))),
             B("Add the two edges. %d plus %d is %d." % (curve, d, P), W("l4", "%d + %d = %d" % (curve, d, P))),
             B("The perimeter of the semicircle is %d %s." % (P, w), ANS("a", "Perimeter = %s" % L(P, u)), MARK("a", "%d" % P)),
             B("Perimeter means all the way round. For a semicircle that is the curve and the flat side together.")]
    return item("semicircle", "Hard", text, L(P, u), F(P), check, "Yes! %d + %d = %d." % (curve, d, P), slips,
                ["The edge of a semicircle has a curved part and a straight part.", "Curved part = half of 22/7 × diameter. Straight part = the diameter.",
                 "A similar one: diameter 14 cm. Curve = 44 ÷ 2 = 22 cm, plus 14 cm makes 36 cm."],
                [("Whole circle's circumference.", "22/7 × %d = %d" % (d, C)), ("Half of it is the curve.", "%d ÷ 2 = %d" % (C, curve)),
                 ("Add the diameter.", "%d + %d = %d" % (curve, d, P))],
                beats, board="geometry")


# ── 9. Equal circles packed in a rectangle ───────────────────────────────────

def packed(r, i):
    rows, cols = [(2, 4), (2, 5), (3, 4), (2, 3)][i % 4]
    rad = r.randint(2, 9)
    d = 2 * rad
    l, b = cols * d, rows * d
    want = ["perimeter", "length", "perimeter", "breadth"][i % 4]
    ans = {"perimeter": 2 * (l + b), "length": l, "breadth": b}[want]
    check = {"perimeter": 2 * (cols + rows) * 2 * rad, "length": cols * 2 * rad, "breadth": rows * 2 * rad}[want]
    u = "cm"
    n = rows * cols
    text = ("%d equal coins, each of radius %d cm, are laid in %d rows of %d inside a rectangular box. They touch each other and the sides of the box. What is the %s of the box?"
            % (n, rad, rows, cols, want))
    show = lambda v: L(v, u)
    if want == "perimeter":
        slips = [slip("%d × %d" % (n, d), "That adds the widths of all %d coins: {sum}. The perimeter is 2 × (length + breadth) of the box." % n, show),
                 slip("%d + %d" % (l, b), "That is one length and one breadth, halfway round: {sum}. Double it.", show),
                 slip("%d × %d" % (l, b), "That multiplies length × breadth, an area: {sum}. The perimeter goes round the edge.", show)]
    else:
        k = cols if want == "length" else rows
        other = rows if want == "length" else cols
        slips = [slip("%d × %d" % (k, rad), "That uses the radius as the width of a coin: {sum}. Each coin is a diameter wide.", show),
                 slip("%d × %d" % (other, d), "That is the %s: {sum}. Check which way the %d coins go." % ("breadth" if want == "length" else "length", k), show),
                 slip("%d × %d" % (n, d), "That lines up all %d coins in one row: {sum}. They are in %d rows of %d." % (n, rows, cols), show)]
    if len({s[0] for s in slips} | {L(ans, u)}) != 4:
        raise Bad("dup")
    ch, ai = ask_order("pk%d" % i, "%d cm" % d, ["%d cm" % rad, "%d cm" % (4 * rad)])
    beats = [B("%d equal coins of radius %d centimetres sit in %d rows of %d, touching each other and the sides of a box. We want the %s of the box." % (n, rad, rows, cols, want),
               G("q", "%d rows of %d coins, radius %d cm, in a box." % (rows, cols, rad)), G("q2", "%s of the box = ?" % want.capitalize()),
               FIG("f", {"kind": "rectangle", "length": "?", "breadth": "?", "grid": {"cols": cols, "rows": rows}, "note": "Each space holds one coin"})),
             B("How wide is one coin, from side to side?", ask=ASK(ch, ai, "Across a coin is its diameter, twice the radius.")),
             B("One coin is a diameter wide: 2 times %d is %d." % (rad, d), W("l1", "2 × %d = %d" % (rad, d)))]
    if want in ("length", "perimeter"):
        beats.append(B("Along the length there are %d coins. %d times %d is %d." % (cols, cols, d, l), W("l2", "%d × %d = %d" % (cols, d, l)), NOTE("l2", "%d" % l, "length")))
    if want in ("breadth", "perimeter"):
        beats.append(B("Across the breadth there are %d rows. %d times %d is %d." % (rows, rows, d, b), W("l3", "%d × %d = %d" % (rows, d, b)), NOTE("l3", "%d" % b, "breadth")))
    if want == "perimeter":
        beats.append(B("Perimeter: %d plus %d is %d, and double is %d." % (l, b, l + b, ans), W("l4", "%d + %d = %d" % (l, b, l + b)), W("l5", "2 × %d = %d" % (l + b, ans))))
    beats += [B("So the %s of the box is %d centimetres." % (want, ans), ANS("a", "%s = %d cm" % (want.capitalize(), ans)), MARK("a", "%d" % ans)),
              B("Each coin takes up one diameter each way. Count the coins along each side, then multiply by the diameter.")]
    steps = [("Each coin is a diameter wide.", "2 × %d = %d" % (rad, d))]
    if want in ("length", "perimeter"):
        steps.append(("Length of the box.", "%d × %d = %d" % (cols, d, l)))
    if want in ("breadth", "perimeter"):
        steps.append(("Breadth of the box.", "%d × %d = %d" % (rows, d, b)))
    if want == "perimeter":
        steps.append(("Perimeter.", "2 × (%d + %d) = %d" % (l, b, ans)))
    return item("packed_" + want, "Hard", text, L(ans, u), F(ans), F(check), "Yes! That is %s." % L(ans, u), slips,
                ["Each coin fills a square space one diameter wide.", "Count the coins along the side you want and multiply by the diameter.",
                 "A similar one: 2 rows of 3 coins of radius 2 cm fill a box 12 cm long and 8 cm wide."],
                steps, beats, board=None)


def build():
    out = []
    out += generate("r_d", 4, r_d, NODE)
    out += generate("circumference", 6, circumference, NODE)
    out += generate("back", 6, back, NODE)
    out += generate("area", 5, area, NODE)
    out += generate("area_from_c", 4, area_from_c, NODE)
    out += generate("wheel", 5, wheel, NODE)
    out += generate("laps", 4, laps, NODE)
    out += generate("semicircle", 4, semicircle, NODE)
    out += generate("packed", 4, packed, NODE)
    return out
