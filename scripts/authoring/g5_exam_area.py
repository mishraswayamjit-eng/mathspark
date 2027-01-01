"""Grade 5 Area and perimeter: exam-level Hard questions, computed here.

Each type function draws clean numbers, computes the answer exactly, builds the wrong
choices from named slips, re-derives the answer a second way and asserts both agree.
See examlib.py for what is checked after. Modelled on the kinds of question the IPM
Grade 5 paper asks (paths round and inside a lawn, crossing roads, tiling, squares cut
from corners, L-shaped plots, fencing, carpets, a wire bent into a new shape, a rectangle
from its perimeter), never on their wording or numbers.

The lessons open with a rectangle figure whose sides are numbers the question states,
and their first working line is that rectangle's area (or perimeter), so the geometry
board of Living Maths can animate that step and hand back to the lesson.
"""
from fractions import Fraction as F

from examlib import ASK, B, FIG, MARK, NOTE, W, item, n, need, person, retry_unless

NODE = "gr5_area"


def clean(x, places=2):
    return (F(x) * 10 ** places).denominator == 1


def sqm(x, u="m"):
    return "%s sq %s" % (n(x), u)


def ln(x, u="m"):
    return "%s %s" % (n(x), u)


def rs(x):
    return "₹%s" % n(x)


UNIT_WORD = {"m": "metres", "cm": "centimetres"}
SQ_WORD = {"m": "square metres", "cm": "square centimetres"}


def rect(L, B, u, inside):
    return FIG("f1", {"kind": "rectangle", "length": ln(L, u), "breadth": ln(B, u), "inside": inside})


def area_beat(L, B, what, u="m", note=None):
    A = L * B
    return B_("First the %s. Its area is length times breadth: %s times %s is %s %s." % (what, n(L), n(B), n(A), SQ_WORD[u]),
              W("a0", "%s × %s = %s" % (n(L), n(B), n(A))), NOTE("a0", "= %s" % n(A), note or what))


B_ = B


# ── 1. A path outside a lawn ─────────────────────────────────────────────────

def h_path_outside(rng, k):
    tpl = "ab"[k % 2]
    L = rng.choice(range(12, 41))
    Bd = rng.choice(range(8, 31))
    retry_unless(L > Bd)
    w = rng.choice([1, 2, 3])
    c = rng.choice([10, 12, 15, 20, 25, 30, 40, 50])
    OL, OB = L + 2 * w, Bd + 2 * w
    lawn, outer = L * Bd, OL * OB
    path = outer - lawn
    need(path == 2 * w * OL + 2 * w * Bd and path == 2 * w * (L + Bd) + 4 * w * w, "path two ways")
    place = rng.choice(["lawn", "garden", "park"])
    q_story = "A rectangular %s is %d m long and %d m wide. A path %d m wide runs all round it on the outside." % (place, L, Bd, w)
    once = (L + w) * (Bd + w) - lawn
    strips = 2 * w * (L + Bd)
    inside = lawn - (L - 2 * w) * (Bd - 2 * w)
    if tpl == "a":
        q = q_story + " What is the area of the path?"
        ans = sqm(path)
        wrong = [(sqm(strips), "This adds the four strips along the %s but leaves out the four corner squares." % place),
                 (sqm(once), "This adds the path's width only once to the length and once to the breadth. It is on both sides."),
                 (sqm(outer), "This is the area of the %s and the path together. Take away the %s." % (place, place)),
                 (sqm(inside), "This puts the path inside the %s. This path is on the outside." % place)]
        last = "So the path has an area of %s." % ans
    else:
        q = q_story + " What is the cost of paving the path at ₹%d per square metre?" % c
        ans = rs(path * c)
        wrong = [(rs(strips * c), "This leaves out the four corner squares of the path."),
                 (rs(once * c), "This adds the path's width only once to each side. It is on both sides."),
                 (rs(outer * c), "This paves the %s as well as the path." % place),
                 (rs(inside * c), "This puts the path inside the %s. This path is on the outside." % place)]
        last = "So paving costs %s." % ans
    hints = [
        "Draw the %s with a bigger rectangle round it. The path is the gap between the two." % place,
        "The path adds its width at both ends, so the outer rectangle is %d + %d + %d m long." % (L, w, w),
        "A similar one: a 10 m by 6 m lawn with a 1 m path outside makes a 12 m by 8 m rectangle of 96 sq m. Take away 60 sq m to leave 36 sq m of path.",
    ]
    steps = [
        "Area of the %s = %d × %d = %d sq m." % (place, L, Bd, lawn),
        "Outer rectangle = (%d + %d + %d) m by (%d + %d + %d) m = %d m by %d m, area %d × %d = %d sq m." % (L, w, w, Bd, w, w, OL, OB, OL, OB, outer),
        "Path = %d − %d = %d sq m." % (outer, lawn, path),
    ]
    if tpl == "b":
        steps.append("Cost = %d × %d = ₹%d." % (path, c, path * c))
    steps.append(last)
    beats = [
        B("A %s is %d metres long and %d metres wide, with a path %d %s wide all round the outside. %s" % (
            place, L, Bd, w, "metre" if w == 1 else "metres", "We want the area of the path." if tpl == "a" else "We want the cost of paving it."),
          W("q", "%s %d m × %d m, path %d m wide outside" % (place.capitalize(), L, Bd, w), "given", True),
          W("q2", "Area of the path = ?" if tpl == "a" else "Cost at ₹%d per sq m = ?" % c, label=True),
          rect(L, Bd, "m", place)),
        area_beat(L, Bd, place),
        B("The path goes round the outside. How much longer is the big outer rectangle than the %s?" % place,
          ask=ASK(["%d m longer" % (2 * w), "%d m longer" % w, "%d m longer" % (4 * w)], 0,
                  "The path sticks out at one end and at the other end, %d %s each time." % (w, "metre" if w == 1 else "metres"), rot=k)),
        B("So the outer length is %d plus %d plus %d, which is %d. The outer width is %d plus %d plus %d, which is %d." % (L, w, w, OL, Bd, w, w, OB),
          W("s1", "%d + %d + %d = %d" % (L, w, w, OL)), W("s2", "%d + %d + %d = %d" % (Bd, w, w, OB))),
        B("The %s and the path together: %d times %d is %d square metres." % (place, OL, OB, outer),
          W("s3", "%d × %d = %d" % (OL, OB, outer)), NOTE("s3", "= %d" % outer, "%s and path" % place)),
        B("The path is the big rectangle take away the %s: %d minus %d is %d square metres." % (place, outer, lawn, path),
          W("s4", "%d − %d = %d" % (outer, lawn, path))),
    ]
    if tpl == "a":
        beats.append(B("So the path has an area of %d square metres." % path, W("ans", "Area of the path = %s" % ans, "answer", True), MARK("ans", ans)))
    else:
        beats.append(B("Each square metre costs %d rupees. %d times %d is %d." % (c, path, c, path * c),
                       W("s5", "%d × %d = %d" % (path, c, path * c)), W("ans", "Cost = %s" % ans, "answer", True), MARK("ans", ans)))
    beats += [
        B("Check with strips. The top and bottom strips run the full outer length: 2 times %d times %d is %d. The two side strips: 2 times %d times %d is %d. Together %d." % (
            OL, w, 2 * OL * w, Bd, w, 2 * Bd * w, path),
          W("c1", "2 × %d × %d = %d" % (OL, w, 2 * OL * w)), W("c2", "2 × %d × %d = %d" % (Bd, w, 2 * Bd * w)), W("c3", "%d + %d = %d" % (2 * OL * w, 2 * Bd * w, path))),
        B("The usual slip is to add the width only once each way. A path all round sticks out at both ends, so add it twice."),
    ]
    note = ("Yes! The outer rectangle is %d m by %d m, so the path is %d − %d = %d sq m." % (OL, OB, outer, lawn, path)) if tpl == "a" else \
        ("Yes! The path is %d sq m, and %d × ₹%d = ₹%d." % (path, path, c, path * c))
    return tpl, item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=("out", L, Bd, w, tpl))


# ── 2. A path inside a field ─────────────────────────────────────────────────

def h_path_inside(rng, k):
    tpl = "ab"[k % 2]
    L = rng.choice(range(15, 61))
    Bd = rng.choice(range(10, 41))
    retry_unless(L > Bd)
    w = rng.choice([1, 2, 3])
    c = rng.choice([10, 12, 15, 20, 25, 30, 40])
    IL, IB = L - 2 * w, Bd - 2 * w
    field, inner = L * Bd, IL * IB
    path = field - inner
    need(path == 2 * w * (L + Bd) - 4 * w * w and path == 2 * w * L + 2 * w * IB, "inside path two ways")
    place = rng.choice(["field", "courtyard", "plot"])
    q_story = "A rectangular %s is %d m long and %d m wide. A path %d m wide runs all round it on the inside, along its edges." % (place, L, Bd, w)
    once = field - (L - w) * (Bd - w)
    twice = 2 * w * (L + Bd)
    outside = (L + 2 * w) * (Bd + 2 * w) - field
    if tpl == "a":
        q = q_story + " What is the area of the path?"
        ans = sqm(path)
        wrong = [(sqm(twice), "This adds the four strips but counts each corner square twice."),
                 (sqm(once), "This takes the path's width off only once each way. It runs along both ends."),
                 (sqm(inner), "This is the part left inside the path, not the path."),
                 (sqm(outside), "This puts the path outside the %s. This path is inside." % place)]
        last = "So the path has an area of %s." % ans
    else:
        q = q_story + " What is the cost of laying the path at ₹%d per square metre?" % c
        ans = rs(path * c)
        wrong = [(rs(twice * c), "This counts each corner square of the path twice."),
                 (rs(once * c), "This takes the path's width off only once each way. It runs along both ends."),
                 (rs(inner * c), "This is the cost for the part inside the path, not the path."),
                 (rs(field * c), "This lays the whole %s, not just the path." % place)]
        last = "So laying the path costs %s." % ans
    hints = [
        "The part inside the path is a smaller rectangle. The path is the %s take away that rectangle." % place,
        "The path takes its width off at both ends, so the inside part is %d − %d − %d m long." % (L, w, w),
        "A similar one: a 10 m by 8 m yard with a 1 m path inside leaves an 8 m by 6 m middle of 48 sq m. The path is 80 − 48 = 32 sq m.",
    ]
    steps = [
        "Area of the %s = %d × %d = %d sq m." % (place, L, Bd, field),
        "Inside part = (%d − %d − %d) m by (%d − %d − %d) m = %d m by %d m, area %d × %d = %d sq m." % (L, w, w, Bd, w, w, IL, IB, IL, IB, inner),
        "Path = %d − %d = %d sq m." % (field, inner, path),
    ]
    if tpl == "b":
        steps.append("Cost = %d × %d = ₹%d." % (path, c, path * c))
    steps.append(last)
    beats = [
        B("A %s is %d metres long and %d metres wide. A path %d %s wide runs round it on the inside. %s" % (
            place, L, Bd, w, "metre" if w == 1 else "metres", "We want the area of the path." if tpl == "a" else "We want the cost of laying it."),
          W("q", "%s %d m × %d m, path %d m wide inside" % (place.capitalize(), L, Bd, w), "given", True),
          W("q2", "Area of the path = ?" if tpl == "a" else "Cost at ₹%d per sq m = ?" % c, label=True),
          rect(L, Bd, "m", "path inside")),
        area_beat(L, Bd, place, note="whole %s" % place),
        B("Inside the path is a smaller rectangle. How much shorter is it than the %s?" % place,
          ask=ASK(["%d m shorter" % (2 * w), "%d m shorter" % w, "%d m shorter" % (4 * w)], 0,
                  "The path runs along both ends, taking %d %s off one end and %d off the other." % (w, "metre" if w == 1 else "metres", w), rot=k)),
        B("So the inside part is %d take away %d take away %d, which is %d long, and %d take away %d take away %d, which is %d wide." % (L, w, w, IL, Bd, w, w, IB),
          W("s1", "%d − %d − %d = %d" % (L, w, w, IL)), W("s2", "%d − %d − %d = %d" % (Bd, w, w, IB))),
        B("Its area: %d times %d is %d square metres." % (IL, IB, inner), W("s3", "%d × %d = %d" % (IL, IB, inner)), NOTE("s3", "= %d" % inner, "inside part")),
        B("The path is the whole %s take away the inside part: %d minus %d is %d." % (place, field, inner, path), W("s4", "%d − %d = %d" % (field, inner, path))),
    ]
    if tpl == "a":
        beats.append(B("So the path has an area of %d square metres." % path, W("ans", "Area of the path = %s" % ans, "answer", True), MARK("ans", ans)))
    else:
        beats.append(B("Each square metre costs %d rupees. %d times %d is %d." % (c, path, c, path * c),
                       W("s5", "%d × %d = %d" % (path, c, path * c)), W("ans", "Cost = %s" % ans, "answer", True), MARK("ans", ans)))
    beats += [
        B("Check with strips. The two long strips are the full length: 2 times %d times %d is %d. The two short strips fit between them: 2 times %d times %d is %d. Together %d." % (
            L, w, 2 * L * w, IB, w, 2 * IB * w, path),
          W("c1", "2 × %d × %d = %d" % (L, w, 2 * L * w)), W("c2", "2 × %d × %d = %d" % (IB, w, 2 * IB * w)), W("c3", "%d + %d = %d" % (2 * L * w, 2 * IB * w, path))),
        B("If you add four full strips, each corner square is counted twice. Taking the inside part away avoids that."),
    ]
    note = ("Yes! The inside part is %d m by %d m, so the path is %d − %d = %d sq m." % (IL, IB, field, inner, path)) if tpl == "a" else \
        ("Yes! The path is %d sq m, and %d × ₹%d = ₹%d." % (path, path, c, path * c))
    return tpl, item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=("in", L, Bd, w, tpl))


# ── 3. Two roads crossing a park ─────────────────────────────────────────────

def h_cross_roads(rng, k):
    tpl = "ab"[k % 2]
    L = rng.choice(range(20, 81, 2))
    Bd = rng.choice(range(12, 61, 2))
    retry_unless(L > Bd)
    w = rng.choice([2, 3, 4, 5])
    c = rng.choice([5, 8, 10, 12, 15, 20])
    park = L * Bd
    left = (L - w) * (Bd - w)
    roads = park - left
    need(roads == w * L + w * Bd - w * w, "roads two ways")
    q_story = ("A rectangular park is %d m long and %d m wide. Two roads, each %d m wide, run through the middle of it, "
               "one parallel to the length and the other parallel to the breadth." % (L, Bd, w))
    both = w * L + w * Bd
    path_round = park - (L - 2 * w) * (Bd - 2 * w)
    if tpl == "a":
        q = q_story + " What is the area of the roads?"
        ans = sqm(roads)
        wrong = [(sqm(both), "This adds the two roads but counts the square where they cross twice."),
                 (sqm(left), "This is the grass left, not the roads."),
                 (sqm(path_round), "This takes the road's width off twice each way, as for a path all round the park."),
                 (sqm(w * L), "This is only the road along the length.")]
        last = "So the roads cover %s." % ans
    else:
        q = q_story + " What is the cost of gravelling the roads at ₹%d per square metre?" % c
        ans = rs(roads * c)
        wrong = [(rs(both * c), "This counts the square where the roads cross twice."),
                 (rs(left * c), "This is the cost for the grass left, not the roads."),
                 (rs(path_round * c), "This takes the width off twice each way, as for a path all round the park."),
                 (rs(w * L * c), "This gravels only the road along the length.")]
        last = "So gravelling costs %s." % ans
    hints = [
        "Slide the four grass pieces together. They make one rectangle, smaller than the park.",
        "Each road takes its width off once: the grass rectangle is (%d − %d) m by (%d − %d) m." % (L, w, Bd, w),
        "A similar one: a 10 m by 8 m park with two 1 m roads leaves 9 m by 7 m of grass, 63 sq m. The roads cover 80 − 63 = 17 sq m.",
    ]
    steps = [
        "Area of the park = %d × %d = %d sq m." % (L, Bd, park),
        "Grass pushed together = %d m by %d m, area %d × %d = %d sq m." % (L - w, Bd - w, L - w, Bd - w, left),
        "Roads = %d − %d = %d sq m." % (park, left, roads),
    ]
    if tpl == "b":
        steps.append("Cost = %d × %d = ₹%d." % (roads, c, roads * c))
    steps.append(last)
    beats = [
        B("A park is %d metres long and %d metres wide. Two roads, each %d metres wide, cross in the middle, one along the length and one along the breadth." % (L, Bd, w),
          W("q", "Park %d m × %d m, two crossing roads %d m wide" % (L, Bd, w), "given", True),
          W("q2", "Area of the roads = ?" if tpl == "a" else "Cost at ₹%d per sq m = ?" % c, label=True),
          rect(L, Bd, "m", "roads")),
        area_beat(L, Bd, "park", note="whole park"),
        B("Here is a neat trick. Slide the four grass pieces together, closing up the roads. How long is the grass rectangle?",
          ask=ASK(["%d − %d" % (L, w), "%d − %d − %d" % (L, w, w), "%d + %d" % (L, w)], 0,
                  "Only one road crosses the length, so only one road's width comes off it.", rot=k)),
        B("The grass is %d take away %d, which is %d long, and %d take away %d, which is %d wide." % (L, w, L - w, Bd, w, Bd - w),
          W("s1", "%d − %d = %d" % (L, w, L - w)), W("s2", "%d − %d = %d" % (Bd, w, Bd - w))),
        B("Its area: %d times %d is %d square metres." % (L - w, Bd - w, left), W("s3", "%d × %d = %d" % (L - w, Bd - w, left)), NOTE("s3", "= %d" % left, "grass")),
        B("The roads are the park take away the grass: %d minus %d is %d." % (park, left, roads), W("s4", "%d − %d = %d" % (park, left, roads))),
    ]
    if tpl == "a":
        beats.append(B("So the roads cover %d square metres." % roads, W("ans", "Area of the roads = %s" % ans, "answer", True), MARK("ans", ans)))
    else:
        beats.append(B("Each square metre costs %d rupees. %d times %d is %d." % (c, roads, c, roads * c),
                       W("s5", "%d × %d = %d" % (roads, c, roads * c)), W("ans", "Cost = %s" % ans, "answer", True), MARK("ans", ans)))
    beats += [
        B("Check road by road: %d times %d is %d, and %d times %d is %d. The crossing square, %d times %d, is in both, so take it away once." % (
            w, L, w * L, w, Bd, w * Bd, w, w),
          W("c1", "%d × %d = %d" % (w, L, w * L)), W("c2", "%d × %d = %d" % (w, Bd, w * Bd)), W("c3", "%d + %d − %d = %d" % (w * L, w * Bd, w * w, roads))),
        B("So with crossing roads, remember the square in the middle belongs to both roads. Count it only once."),
    ]
    note = ("Yes! The grass makes %d m by %d m = %d sq m, so the roads are %d − %d = %d sq m." % (L - w, Bd - w, left, park, left, roads)) if tpl == "a" else \
        ("Yes! The roads cover %d sq m, and %d × ₹%d = ₹%d." % (roads, roads, c, roads * c))
    return tpl, item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=("cross", L, Bd, w, tpl))


# ── 4. Tiling a floor ────────────────────────────────────────────────────────

def h_tiles(rng, k):
    tpl = "ab"[k % 2]
    s = rng.choice([20, 25, 50])
    L = rng.choice(range(3, 13))
    Bd = rng.choice(range(3, 11))
    retry_unless(L > Bd)
    per_m = 100 // s
    per_sq = per_m * per_m
    A = L * Bd
    tiles = A * per_sq
    need(tiles == (L * 100 // s) * (Bd * 100 // s), "tiles two ways")
    c = rng.choice([8, 10, 12, 15, 20, 25, 30, 40])
    room = rng.choice(["room", "hall", "kitchen floor"])
    name, he, his, him = person(rng)
    q_story = "%s's %s is %d m long and %d m wide. It is to be covered with square tiles of side %d cm." % (name, room, L, Bd, s)
    edge = 2 * (L + Bd) * per_m
    one_way = A * per_m
    if tpl == "a":
        q = q_story + " How many tiles are needed?"
        ans = "%d tiles" % tiles
        wrong = [("%d tiles" % one_way, "This fits %d tiles in each square metre, but that is only one row of it." % per_m),
                 ("%d tiles" % edge, "This counts only the tiles along the edges of the %s." % room),
                 ("%d tiles" % A, "This counts one tile for each square metre. A tile is much smaller than that.")]
        last = "So %d tiles are needed." % tiles
    else:
        q = q_story + " Each tile costs ₹%d. What is the cost of the tiles?" % c
        ans = rs(tiles * c)
        wrong = [(rs(one_way * c), "This fits only one row of tiles in each square metre."),
                 (rs(edge * c), "This pays only for the tiles along the edges."),
                 (rs(A * c), "This buys one tile for each square metre. A tile is much smaller than that.")]
        last = "So the tiles cost %s." % ans
    hints = [
        "Find the area of the floor in square metres first.",
        "1 m is 100 cm, so %d tiles fit along one metre. How many fit in one square metre?" % per_m,
        "A similar one: tiles of side 50 cm. 2 fit along a metre, so 4 fit in a square metre, and a 3 m by 2 m floor needs 6 × 4 = 24 tiles.",
    ]
    steps = [
        "Area of the floor = %d × %d = %d sq m." % (L, Bd, A),
        "Along 1 m: 100 ÷ %d = %d tiles, so 1 sq m holds %d × %d = %d tiles." % (s, per_m, per_m, per_m, per_sq),
        "Tiles = %d × %d = %d." % (A, per_sq, tiles),
    ]
    if tpl == "b":
        steps.append("Cost = %d × %d = ₹%d." % (tiles, c, tiles * c))
    steps.append(last)
    beats = [
        B("%s's %s is %d metres long and %d metres wide. It is to be tiled with square tiles of side %d centimetres. %s" % (
            name, room, L, Bd, s, "How many tiles?" if tpl == "a" else "What do the tiles cost?"),
          W("q", "Floor %d m × %d m, tiles %d cm × %d cm" % (L, Bd, s, s), "given", True),
          W("q2", "Number of tiles = ?" if tpl == "a" else "Cost at ₹%d a tile = ?" % c, label=True),
          rect(L, Bd, "m", "floor")),
        area_beat(L, Bd, "floor"),
        B("The tiles are measured in centimetres. How many centimetres make one metre?",
          W("l1", "1 m = 100 cm", label=True),
          ask=ASK(["100", "10", "1000"], 0, "One metre is one hundred centimetres.", rot=k)),
        B("So along one metre, %d tiles fit: 100 divided by %d is %d." % (per_m, s, per_m), W("s1", "100 ÷ %d = %d" % (s, per_m))),
        B("One square metre is %d rows of %d tiles: %d times %d is %d tiles." % (per_m, per_m, per_m, per_m, per_sq),
          W("s2", "%d × %d = %d" % (per_m, per_m, per_sq)), NOTE("s2", "= %d" % per_sq, "tiles in 1 sq m")),
        B("The floor is %d square metres. %d times %d is %d tiles." % (A, A, per_sq, tiles), W("s3", "%d × %d = %d" % (A, per_sq, tiles))),
    ]
    if tpl == "a":
        beats.append(B("So %d tiles are needed." % tiles, W("ans", "Number of tiles = %s" % ans, "answer", True), MARK("ans", ans)))
    else:
        beats.append(B("Each tile costs %d rupees. %d times %d is %d." % (c, tiles, c, tiles * c),
                       W("s4", "%d × %d = %d" % (tiles, c, tiles * c)), W("ans", "Cost = %s" % ans, "answer", True), MARK("ans", ans)))
    beats += [
        B("Check another way. Along the length, %d times %d is %d tiles. Along the width, %d times %d is %d. And %d times %d is %d." % (
            L, per_m, L * per_m, Bd, per_m, Bd * per_m, L * per_m, Bd * per_m, tiles),
          W("c1", "%d × %d = %d" % (L, per_m, L * per_m)), W("c2", "%d × %d = %d" % (Bd, per_m, Bd * per_m)),
          W("c3", "%d × %d = %d" % (L * per_m, Bd * per_m, tiles))),
        B("So for tiles, get the units the same first, then see how many tiles fill one square metre."),
    ]
    note = ("Yes! %d tiles fit in a square metre and the floor is %d sq m, so %d × %d = %d." % (per_sq, A, A, per_sq, tiles)) if tpl == "a" else \
        ("Yes! The floor needs %d tiles, and %d × ₹%d = ₹%d." % (tiles, tiles, c, tiles * c))
    return tpl, item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=("tile", L, Bd, s, tpl))


# ── 5. Squares cut from the corners of a sheet ───────────────────────────────

def h_corner_squares(rng, k):
    tpl = "ab"[k % 2]
    L = rng.choice(range(20, 61, 2))
    Bd = rng.choice(range(14, 41, 2))
    retry_unless(L > Bd)
    c = rng.choice([2, 3, 4, 5, 6])
    retry_unless(Bd - 2 * c >= 6)
    sheet = L * Bd
    cut = 4 * c * c
    left = sheet - cut
    bl, bb = L - 2 * c, Bd - 2 * c
    base = bl * bb
    need(left == base + 2 * c * bl + 2 * c * bb, "sheet left two ways")
    what = rng.choice(["sheet of cardboard", "sheet of tin", "sheet of chart paper"])
    q_story = "A square of side %d cm is cut from each corner of a rectangular %s %d cm long and %d cm wide." % (c, what, L, Bd)
    if tpl == "a":
        q = q_story + " What is the area of the sheet left?"
        ans = sqm(left, "cm")
        wrong = [(sqm(sheet - c * c, "cm"), "This cuts a square from only one corner. There are four corners."),
                 (sqm(sheet - 4 * c, "cm"), "This takes away 4 × %d. Each square's area is %d × %d." % (c, c, c)),
                 (sqm(base, "cm"), "This is only the middle part. The flaps along the sides are still there."),
                 (sqm(sheet, "cm"), "This is the whole sheet, before the squares are cut.")]
        q2 = "Area left = ?"
        last = "So the sheet left has an area of %s." % ans
        hints = [
            "The sheet left is the whole sheet take away the four small squares.",
            "Each small square has an area of %d × %d sq cm, and there are four of them." % (c, c),
            "A similar one: a 10 cm by 8 cm card with a 1 cm square cut from each corner leaves 80 − 4 = 76 sq cm.",
        ]
        steps = [
            "Area of the sheet = %d × %d = %d sq cm." % (L, Bd, sheet),
            "Four squares = 4 × %d × %d = %d sq cm." % (c, c, cut),
            "Sheet left = %d − %d = %d sq cm." % (sheet, cut, left),
            last,
        ]
        beats = [
            B("A square of side %d centimetres is cut from each corner of a sheet %d centimetres long and %d centimetres wide. How much sheet is left?" % (c, L, Bd),
              W("q", "Sheet %d cm × %d cm, %d cm square cut from each corner" % (L, Bd, c), "given", True),
              W("q2", q2, label=True), rect(L, Bd, "cm", q2)),
            area_beat(L, Bd, "whole sheet", "cm", note="whole sheet"),
            B("Each corner square is %d by %d. What is the area of one of them?" % (c, c),
              ask=ASK(["%d sq cm" % (c * c), "%d sq cm" % (2 * c), "%d sq cm" % (4 * c)], 0,
                      "A square's area is side times side: %d times %d." % (c, c), rot=k)),
            B("%d times %d is %d, and there are four corners: 4 times %d is %d square centimetres cut away." % (c, c, c * c, c * c, cut),
              W("s1", "%d × %d = %d" % (c, c, c * c)), W("s2", "4 × %d = %d" % (c * c, cut))),
            B("What is left is the sheet take away the squares: %d minus %d is %d." % (sheet, cut, left),
              W("s3", "%d − %d = %d" % (sheet, cut, left)), W("ans", "Area left = %s" % ans, "answer", True), MARK("ans", ans)),
            B("Check by pieces: the middle is %d by %d, which is %d. The long flaps are 2 times %d times %d, which is %d, and the short flaps 2 times %d times %d, which is %d." % (
                bl, bb, base, c, bl, 2 * c * bl, c, bb, 2 * c * bb),
              W("c1", "%d × %d = %d" % (bl, bb, base)), W("c2", "2 × %d × %d = %d" % (c, bl, 2 * c * bl)), W("c3", "2 × %d × %d = %d" % (c, bb, 2 * c * bb))),
            B("Those add up: %d plus %d plus %d is %d. It matches." % (base, 2 * c * bl, 2 * c * bb, left), W("c4", "%d + %d + %d = %d" % (base, 2 * c * bl, 2 * c * bb, left))),
            B("So when squares are cut off, take away their areas, side times side, not their sides."),
        ]
        note = "Yes! The sheet is %d sq cm and the four squares are %d sq cm, leaving %d sq cm." % (sheet, cut, left)
    else:
        q = q_story + " The flaps are then folded up to make an open box. What is the area of the base of the box?"
        ans = sqm(base, "cm")
        wrong = [(sqm((L - c) * (Bd - c), "cm"), "This takes the side of the square off only one end. It is cut from both ends."),
                 (sqm(left, "cm"), "This is all the sheet left, flaps and all. The flaps fold up to make the sides."),
                 (sqm(sheet, "cm"), "This is the whole sheet, before the squares are cut."),
                 (sqm(sheet - cut, "cm"), "This is the sheet left after cutting. The flaps fold up, so they are not the base.")]
        q2 = "Area of the base = ?"
        last = "So the base has an area of %s." % ans
        hints = [
            "When the flaps fold up, the base is the middle rectangle of the sheet.",
            "A square comes off both ends of the length, so the base is %d − %d − %d cm long." % (L, c, c),
            "A similar one: a 10 cm by 8 cm card with 1 cm squares cut from the corners folds into a box with an 8 cm by 6 cm base, 48 sq cm.",
        ]
        steps = [
            "Length of the base = %d − %d − %d = %d cm." % (L, c, c, bl),
            "Breadth of the base = %d − %d − %d = %d cm." % (Bd, c, c, bb),
            "Area of the base = %d × %d = %d sq cm." % (bl, bb, base),
            last,
        ]
        beats = [
            B("A square of side %d centimetres is cut from each corner of a sheet %d centimetres long and %d centimetres wide. The flaps fold up into an open box." % (c, L, Bd),
              W("q", "Sheet %d cm × %d cm, %d cm square cut from each corner" % (L, Bd, c), "given", True),
              W("q2", q2, label=True)),
            B("When the flaps fold up, the base is the middle rectangle. How much shorter than the sheet is it?",
              ask=ASK(["%d cm shorter" % (2 * c), "%d cm shorter" % c, "%d cm shorter" % (4 * c)], 0,
                      "A square is cut from both ends of each long side, %d centimetres each time." % c, rot=k)),
            B("So the base is %d take away %d take away %d, which is %d long." % (L, c, c, bl), W("s1", "%d − %d − %d = %d" % (L, c, c, bl))),
            B("And %d take away %d take away %d, which is %d wide." % (Bd, c, c, bb), W("s2", "%d − %d − %d = %d" % (Bd, c, c, bb))),
            B("Its area: %d times %d is %d square centimetres." % (bl, bb, base),
              W("s3", "%d × %d = %d" % (bl, bb, base)), W("ans", "Area of the base = %s" % ans, "answer", True), MARK("ans", ans)),
            B("Check: the flaps fold up to a height of %d, and the base is smaller than the sheet, %d against %d. Sensible." % (c, base, sheet),
              W("c1", "%d × %d = %d" % (L, Bd, sheet))),
            B("So for a box from a sheet, take the cut twice off each side: once for each end."),
        ]
        note = "Yes! The base is %d cm by %d cm, which is %d sq cm." % (bl, bb, base)
    return tpl, item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=("corner", L, Bd, c, tpl))


# ── 6. An L-shaped plot (a corner cut away) ──────────────────────────────────

def h_l_shape(rng, k):
    tpl = "ab"[k % 2]
    L = rng.choice(range(16, 51))
    Bd = rng.choice(range(10, 41))
    retry_unless(L > Bd)
    p = rng.choice(range(3, L // 2 + 1))
    qq = rng.choice(range(3, Bd // 2 + 1))
    retry_unless(p != qq)
    full = L * Bd
    notch = p * qq
    area = full - notch
    per = 2 * (L + Bd)
    need(area == L * (Bd - qq) + (L - p) * qq, "L-shape area two ways")
    need(per == L + Bd + (L - p) + (Bd - qq) + p + qq, "L-shape perimeter two ways")
    q_story = "A rectangular plot is %d m long and %d m wide. A rectangle %d m long and %d m wide is cut away from one corner, leaving an L-shaped plot." % (L, Bd, p, qq)
    if tpl == "a":
        q = q_story + " What is the area of the L-shaped plot?"
        ans = sqm(area)
        wrong = [(sqm(full - 2 * notch), "This takes the corner away twice."),
                 (sqm(full - (p + qq)), "This takes away %d + %d. The corner's area is %d × %d." % (p, qq, p, qq)),
                 (sqm(full), "This is the whole rectangle, before the corner is cut away."),
                 (sqm(notch), "This is the corner that was cut away.")]
        q2 = "Area = ?"
        last = "So the L-shaped plot has an area of %s." % ans
        hints = [
            "The L-shape is the whole rectangle take away the corner.",
            "The whole rectangle is %d × %d sq m and the corner is %d × %d sq m." % (L, Bd, p, qq),
            "A similar one: a 10 m by 6 m plot with a 4 m by 2 m corner cut away leaves 60 − 8 = 52 sq m.",
        ]
        steps = [
            "Whole rectangle = %d × %d = %d sq m." % (L, Bd, full),
            "Corner = %d × %d = %d sq m." % (p, qq, notch),
            "L-shape = %d − %d = %d sq m." % (full, notch, area),
            last,
        ]
        beats = [
            B("A plot %d metres by %d metres has a corner %d metres by %d metres cut away. We want the area of the L-shape left." % (L, Bd, p, qq),
              W("q", "Plot %d m × %d m, corner %d m × %d m cut away" % (L, Bd, p, qq), "given", True),
              W("q2", "Area of the L-shape = ?", label=True), rect(L, Bd, "m", q2)),
            area_beat(L, Bd, "whole plot", note="whole plot"),
            B("The corner cut away is a rectangle too. How do we find its area?",
              ask=ASK(["%d × %d" % (p, qq), "%d + %d" % (p, qq), "2 × (%d + %d)" % (p, qq)], 0,
                      "Area is length times breadth, for the corner as for any rectangle.", rot=k)),
            B("%d times %d is %d square metres." % (p, qq, notch), W("s1", "%d × %d = %d" % (p, qq, notch)), NOTE("s1", "= %d" % notch, "corner")),
            B("The L-shape is the whole plot take away the corner: %d minus %d is %d." % (full, notch, area),
              W("s2", "%d − %d = %d" % (full, notch, area)), W("ans", "Area of the L-shape = %s" % ans, "answer", True), MARK("ans", ans)),
            B("Check by cutting the L into two rectangles. A strip the full length: %d times %d is %d. The rest: %d times %d is %d." % (
                L, Bd - qq, L * (Bd - qq), L - p, qq, (L - p) * qq),
              W("c0", "%d − %d = %d" % (Bd, qq, Bd - qq)), W("c1", "%d × %d = %d" % (L, Bd - qq, L * (Bd - qq))),
              W("c0b", "%d − %d = %d" % (L, p, L - p)), W("c2", "%d × %d = %d" % (L - p, qq, (L - p) * qq)),
              W("c3", "%d + %d = %d" % (L * (Bd - qq), (L - p) * qq, area))),
            B("So for a shape with a piece missing, find the whole and take away the piece."),
        ]
        note = "Yes! The whole plot is %d sq m and the corner is %d sq m, leaving %d sq m." % (full, notch, area)
    else:
        q = q_story + " What is the perimeter of the L-shaped plot?"
        ans = ln(per)
        wrong = [(ln(per - 2 * (p + qq)), "This takes off the two sides of the corner but forgets the two new edges that take their place."),
                 (ln(per + 2 * (p + qq)), "This adds the two new edges but forgets that two old edges got shorter."),
                 (ln(per - (p + qq)), "This takes the corner's two sides off the perimeter. The new edges are just as long."),
                 (ln(2 * (L - p + Bd - qq)), "This uses the shorter sides only.")]
        q2 = "Perimeter = ?"
        last = "So the perimeter is %s." % ans
        hints = [
            "Walk round the L-shape. The two new edges at the corner are exactly as long as the pieces cut off the old edges.",
            "So the perimeter of the L-shape is the same as the perimeter of the whole %d m by %d m rectangle." % (L, Bd),
            "A similar one: a 10 m by 6 m plot with a corner cut away still has a perimeter of 2 × (10 + 6) = 32 m.",
        ]
        steps = [
            "Going round: %d + %d + %d + %d + %d + %d." % (L, Bd - qq, p, qq, L - p, Bd),
            "That is %d + %d + %d + %d + %d + %d = %d m." % (L, Bd - qq, p, qq, L - p, Bd, per),
            "It equals 2 × (%d + %d) = %d m, the whole rectangle's perimeter." % (L, Bd, per),
            last,
        ]
        beats = [
            B("A plot %d metres by %d metres has a corner %d metres by %d metres cut away. We want the perimeter of the L-shape." % (L, Bd, p, qq),
              W("q", "Plot %d m × %d m, corner %d m × %d m cut away" % (L, Bd, p, qq), "given", True),
              W("q2", q2, label=True), rect(L, Bd, "m", "Perimeter = ?")),
            B("First the whole rectangle. Its perimeter is 2 times, %d plus %d, which is %d metres." % (L, Bd, per),
              W("a0", "2 × (%d + %d) = %d" % (L, Bd, per)), NOTE("a0", "= %d" % per, "whole rectangle")),
            B("Now cut the corner away. The top edge loses %d and the side loses %d. What takes their place?" % (p, qq),
              ask=ASK(["two new edges, %d and %d" % (qq, p), "nothing", "one edge of %d" % (p + qq)], 0,
                      "Walk round the notch: you go in by %d and across by %d, the same lengths that came off." % (qq, p), rot=k)),
            B("Let us walk round the L and add every edge: %d, %d, %d, %d, %d and %d." % (L, Bd - qq, p, qq, L - p, Bd),
              W("s0", "%d − %d = %d" % (Bd, qq, Bd - qq)), W("s0b", "%d − %d = %d" % (L, p, L - p)),
              W("s1", "%d + %d + %d + %d + %d + %d = %d" % (L, Bd - qq, p, qq, L - p, Bd, per))),
            B("So the perimeter is %d metres, the same as the whole rectangle." % per, W("ans", "Perimeter = %s" % ans, "answer", True), MARK("ans", ans)),
            B("The area got smaller, but the walk round is just as long. The new edges make up exactly for what the old ones lost."),
        ]
        note = "Yes! The new edges are exactly as long as the pieces cut off, so the perimeter stays 2 × (%d + %d) = %d m." % (L, Bd, per)
    return tpl, item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=("L", L, Bd, p, qq, tpl))


# ── 7. Fencing a field ───────────────────────────────────────────────────────

def h_fencing(rng, k):
    tpl = "ab"[k % 2]
    L = rng.choice(range(20, 121, 2))
    Bd = rng.choice(range(12, 81, 2))
    retry_unless(L > Bd)
    per = 2 * (L + Bd)
    need(per == L + Bd + L + Bd, "perimeter two ways")
    if tpl == "a":
        g = rng.choice([2, 3, 4, 5])
        c = rng.choice([10, 12, 15, 18, 20, 25, 30])
        fence = per - g
        cost = fence * c
        q = "A rectangular field is %d m long and %d m wide. It is to be fenced all round, leaving a gate %d m wide. Fencing costs ₹%d per metre. What is the cost of fencing?" % (L, Bd, g, c)
        ans = rs(cost)
        wrong = [(rs(per * c), "This fences the gate too. The gate needs no fence."),
                 (rs((L + Bd - g) * c), "This goes only half way round: one length and one breadth."),
                 (rs((per + g) * c), "This adds the gate's width instead of taking it away."),
                 (rs(L * Bd * c), "This uses the area. A fence goes round the edge.")]
        hints = [
            "A fence goes round the edge, so start with the perimeter.",
            "The gate takes %d m off the length of fence needed." % g,
            "A similar one: a 10 m by 5 m yard has a perimeter of 30 m. With a 2 m gate, 28 m of fence at ₹10 a metre costs ₹280.",
        ]
        steps = [
            "Perimeter = 2 × (%d + %d) = %d m." % (L, Bd, per),
            "Fence needed = %d − %d = %d m." % (per, g, fence),
            "Cost = %d × %d = ₹%d." % (fence, c, cost),
            "So fencing costs %s." % ans,
        ]
        beats = [
            B("A field is %d metres long and %d metres wide. It is fenced all round, except for a gate %d metres wide. Fencing costs %d rupees a metre." % (L, Bd, g, c),
              W("q", "Field %d m × %d m, gate %d m, ₹%d per m" % (L, Bd, g, c), "given", True),
              W("q2", "Cost of fencing = ?", label=True), rect(L, Bd, "m", "field")),
            B("A fence runs round the edge, so we need the perimeter. 2 times, %d plus %d, is %d metres." % (L, Bd, per),
              W("a0", "2 × (%d + %d) = %d" % (L, Bd, per)), NOTE("a0", "= %d" % per, "all round")),
            B("What about the gate?",
              ask=ASK(["take %d m away" % g, "add %d m" % g, "leave it"], 0, "The gate is a gap in the fence, so no fencing is needed there.", rot=k)),
            B("%d minus %d is %d metres of fence." % (per, g, fence), W("s1", "%d − %d = %d" % (per, g, fence))),
            B("Each metre costs %d rupees: %d times %d is %d." % (c, fence, c, cost),
              W("s2", "%d × %d = %d" % (fence, c, cost)), W("ans", "Cost = %s" % ans, "answer", True), MARK("ans", ans)),
            B("Check: without the gate it would be %d times %d, which is %d. The gate saves %d times %d, which is %d. And %d minus %d is %d." % (
                per, c, per * c, g, c, g * c, per * c, g * c, cost),
              W("c1", "%d × %d = %d" % (per, c, per * c)), W("c2", "%d × %d = %d" % (g, c, g * c)), W("c3", "%d − %d = %d" % (per * c, g * c, cost))),
            B("So for fencing, use the perimeter, not the area, and take away any gate."),
        ]
        note = "Yes! The fence is %d − %d = %d m long, and %d × ₹%d = ₹%d." % (per, g, fence, fence, c, cost)
        key = ("fenceA", L, Bd, g, c)
    else:
        r = rng.choice([3, 4, 5, 6])
        wire = r * per
        q = "A rectangular garden is %d m long and %d m wide. How many metres of wire are needed to go round it %d times?" % (L, Bd, r)
        ans = ln(wire)
        wrong = [(ln(r * (L + Bd)), "This goes only half way round each time: one length and one breadth."),
                 (ln(per), "This is enough wire for one round only."),
                 (ln(r * (2 * L + Bd)), "This leaves out one breadth each round."),
                 (ln(per + r), "This adds %d instead of multiplying by it." % r)]
        hints = [
            "One round of wire is the perimeter of the garden.",
            "The perimeter is 2 × (%d + %d) m. The wire goes round %d times." % (L, Bd, r),
            "A similar one: a 10 m by 5 m garden has a perimeter of 30 m, so 4 rounds of wire need 120 m.",
        ]
        steps = [
            "One round = 2 × (%d + %d) = %d m." % (L, Bd, per),
            "%d rounds = %d × %d = %d m." % (r, r, per, wire),
            "So %s of wire is needed." % ans,
        ]
        beats = [
            B("A garden is %d metres long and %d metres wide. Wire goes round it %d times. How much wire is that?" % (L, Bd, r),
              W("q", "Garden %d m × %d m, wire round it %d times" % (L, Bd, r), "given", True),
              W("q2", "Length of wire = ?", label=True), rect(L, Bd, "m", "garden")),
            B("One round of wire is the perimeter: 2 times, %d plus %d, is %d metres." % (L, Bd, per),
              W("a0", "2 × (%d + %d) = %d" % (L, Bd, per)), NOTE("a0", "= %d" % per, "one round")),
            B("How do we get %d rounds?" % r,
              ask=ASK(["%d × %d" % (r, per), "%d + %d" % (per, r), "%d × %d" % (r, L + Bd)], 0,
                      "Each round needs the whole perimeter again, so multiply the perimeter by the number of rounds.", rot=k)),
            B("%d times %d is %d metres." % (r, per, wire),
              W("s1", "%d × %d = %d" % (r, per, wire)), W("ans", "Wire = %s" % ans, "answer", True), MARK("ans", ans)),
            B("Check: each round is two lengths and two breadths. %d rounds is %d lengths and %d breadths: %d times %d plus %d times %d is %d." % (
                r, 2 * r, 2 * r, 2 * r, L, 2 * r, Bd, wire),
              W("c1", "%d × %d + %d × %d = %d" % (2 * r, L, 2 * r, Bd, wire))),
            B("So for rounds of wire or rope, find one round, the perimeter, then multiply."),
        ]
        note = "Yes! One round is %d m, so %d rounds need %d m." % (per, r, wire)
        key = ("fenceB", L, Bd, r)
    return tpl, item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=key)


# ── 8. Carpeting a room ──────────────────────────────────────────────────────

WIDTHS = [(50, "50 cm", F(1, 2)), (75, "75 cm", F(3, 4)), (80, "80 cm", F(4, 5)), (None, "1.5 m", F(3, 2)), (None, "2 m", F(2))]


def h_carpet(rng, k):
    tpl = "ab"[k % 2]
    L = rng.choice(range(4, 16))
    Bd = rng.choice(range(3, 13))
    retry_unless(L > Bd)
    cm, wtext, w = rng.choice(WIDTHS)
    A = L * Bd
    length = F(A) / w
    retry_unless(length.denominator == 1)
    length = int(length)
    need(length * w == L * Bd, "carpet two ways")
    c = rng.choice([40, 50, 60, 75, 80, 100, 120, 150])
    q_story = "A room is %d m long and %d m wide. Its floor is to be covered with a carpet %s wide." % (L, Bd, wtext)
    wrong_common = []
    if cm:
        lw = F(A, cm)
        if clean(lw):
            wrong_common.append((lw, "This divides by %d without changing %s into metres." % (cm, wtext)))
    wrong_common.append((A * w if clean(A * w) else 2 * (L + Bd), "This multiplies by the width instead of dividing." if clean(A * w) else "This is the perimeter of the room."))
    wrong_common.append((2 * (L + Bd), "This is the perimeter of the room, the edge only."))
    wrong_common.append((A, "This is the area of the floor in square metres, not the length of carpet."))
    if tpl == "a":
        q = q_story + " What length of carpet is needed?"
        ans = ln(length)
        wrong = [(ln(x), note) for x, note in wrong_common]
        last = "So %s of carpet is needed." % ans
    else:
        q = q_story + " The carpet costs ₹%d per metre. What is the cost of carpeting the room?" % c
        ans = rs(length * c)
        wrong = [(rs(x * c), note) for x, note in wrong_common]
        last = "So carpeting costs %s." % ans
    hints = [
        "The carpet must cover the floor's area. Find that in square metres first.",
        "The carpet is a long rectangle %s wide. Its length times its width must make the floor's area." % wtext,
        "A similar one: a floor of 12 sq m and a carpet 2 m wide need 12 ÷ 2 = 6 m of carpet.",
    ]
    steps = [
        "Area of the floor = %d × %d = %d sq m." % (L, Bd, A),
    ]
    if cm:
        steps.append("Width of the carpet = %d cm = %s m." % (cm, n(w)))
    steps.append("Length of carpet = %d ÷ %s = %d m." % (A, n(w), length))
    if tpl == "b":
        steps.append("Cost = %d × %d = ₹%d." % (length, c, length * c))
    steps.append(last)
    beats = [
        B("A room is %d metres long and %d metres wide. A carpet %s wide will cover the floor. %s" % (
            L, Bd, wtext.replace("cm", "centimetres").replace(" m", " metres"), "How long must the carpet be?" if tpl == "a" else "What will it cost?"),
          W("q", "Room %d m × %d m, carpet %s wide" % (L, Bd, wtext), "given", True),
          W("q2", "Length of carpet = ?" if tpl == "a" else "Cost at ₹%d per m = ?" % c, label=True),
          rect(L, Bd, "m", "floor")),
        area_beat(L, Bd, "floor"),
        B("The carpet is a long rectangle. Its area must be the same as the floor's. Which sum gives its length?",
          ask=ASK(["area ÷ width", "area × width", "area − width"], 0,
                  "For a rectangle, length times width is the area. So the length is the area divided by the width.", rot=k)),
    ]
    if cm:
        beats.append(B("The width is in centimetres. 100 centimetres make a metre, so %d centimetres is %s of a metre." % (cm, n(w)),
                       W("l1", "%d cm = %s m" % (cm, n(w)), label=True), W("s0", "%d ÷ 100 = %s" % (cm, n(w)))))
    beats.append(B("%d divided by %s is %d metres of carpet." % (A, n(w), length), W("s1", "%d ÷ %s = %d" % (A, n(w), length))))
    if tpl == "a":
        beats.append(B("So the carpet must be %d metres long." % length, W("ans", "Length of carpet = %s" % ans, "answer", True), MARK("ans", ans)))
    else:
        beats.append(B("Each metre costs %d rupees: %d times %d is %d." % (c, length, c, length * c),
                       W("s2", "%d × %d = %d" % (length, c, length * c)), W("ans", "Cost = %s" % ans, "answer", True), MARK("ans", ans)))
    beats += [
        B("Check: %d metres of carpet, %s metres wide, covers %d times %s, which is %d square metres, the floor." % (length, n(w), length, n(w), A),
          W("c1", "%d × %s = %d" % (length, n(w), A))),
        B("So for a carpet of a given width, share the floor's area by the width, in the same units."),
    ]
    note = ("Yes! The floor is %d sq m and the carpet is %s m wide, so %d ÷ %s = %d m." % (A, n(w), A, n(w), length)) if tpl == "a" else \
        ("Yes! The room needs %d m of carpet, and %d × ₹%d = ₹%d." % (length, length, c, length * c))
    return tpl, item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=("carpet", L, Bd, wtext, tpl))


# ── 9. A wire bent into a square ─────────────────────────────────────────────

def h_wire(rng, k):
    tpl = "ab"[k % 2]
    L = rng.choice(range(8, 41))
    Bd = rng.choice(range(4, 31))
    retry_unless(L > Bd and (L + Bd) % 2 == 0)
    per = 2 * (L + Bd)
    side = per // 4
    sq = side * side
    rect_a = L * Bd
    diff = sq - rect_a
    need(side * 2 == L + Bd and diff == ((L - Bd) // 2) ** 2, "square from wire two ways")
    q_story = "A wire is bent to make a rectangle %d cm long and %d cm wide. The same wire is then bent to make a square." % (L, Bd)
    if tpl == "a":
        q = q_story + " What is the area of the square?"
        ans = sqm(sq, "cm")
        wrong = [(sqm((per // 2) ** 2, "cm"), "This takes half the wire as the side. A square has four equal sides."),
                 (sqm(rect_a, "cm"), "This is the area of the rectangle. The square's area is different."),
                 (sqm(per, "cm"), "This is the length of the wire, not the area."),
                 (sqm(side * 4, "cm"), "This multiplies the side by 4. Area is side × side.")]
        hints = [
            "The wire's length is the rectangle's perimeter, and the square uses all of it.",
            "The rectangle's perimeter is 2 × (%d + %d) cm. A square shares that equally over four sides." % (L, Bd),
            "A similar one: a 7 cm by 3 cm rectangle uses 20 cm of wire. As a square, each side is 5 cm and the area is 25 sq cm.",
        ]
        steps = [
            "Length of wire = 2 × (%d + %d) = %d cm." % (L, Bd, per),
            "Side of the square = %d ÷ 4 = %d cm." % (per, side),
            "Area of the square = %d × %d = %d sq cm." % (side, side, sq),
            "So the square has an area of %s." % ans,
        ]
        beats = [
            B("A wire makes a rectangle %d centimetres by %d centimetres. Bent again, it makes a square. What is the square's area?" % (L, Bd),
              W("q", "Rectangle %d cm × %d cm, same wire made into a square" % (L, Bd), "given", True),
              W("q2", "Area of the square = ?", label=True)),
            B("What stays the same when the wire is bent again?",
              ask=ASK(["the length of wire", "the area", "the longest side"], 0,
                      "It is the same piece of wire, so its length does not change. The area can change.", rot=k)),
            B("The wire's length is the rectangle's perimeter: 2 times, %d plus %d, is %d centimetres." % (L, Bd, per),
              W("s1", "2 × (%d + %d) = %d" % (L, Bd, per)), NOTE("s1", "= %d" % per, "wire")),
            B("A square has four equal sides: %d divided by 4 is %d." % (per, side), W("s2", "%d ÷ 4 = %d" % (per, side))),
            B("Its area is side times side: %d times %d is %d square centimetres." % (side, side, sq),
              W("s3", "%d × %d = %d" % (side, side, sq)), W("ans", "Area of the square = %s" % ans, "answer", True), MARK("ans", ans)),
            B("Check: 4 sides of %d use 4 times %d, which is %d centimetres of wire. The same wire." % (side, side, per), W("c1", "4 × %d = %d" % (side, per))),
            B("So when a wire changes shape, the perimeter stays the same. Use it to find the new sides."),
        ]
        note = "Yes! The wire is %d cm, so each side is %d cm and the area is %d × %d = %d sq cm." % (per, side, side, side, sq)
    else:
        q = q_story + " How much more area does the square enclose than the rectangle?"
        ans = sqm(diff, "cm")
        wrong = [(sqm(sq, "cm"), "This is the whole area of the square. The question asks how much more it is."),
                 (sqm((L - Bd) ** 2, "cm"), "This squares the whole gap between the sides. The square's side is half way between them."),
                 (sqm(rect_a, "cm"), "This is the area of the rectangle."),
                 (sqm((per // 2) ** 2 - rect_a, "cm"), "This takes half the wire as the square's side. A square has four equal sides.")]
        hints = [
            "The square uses the same wire, so it has the same perimeter as the rectangle.",
            "Find the square's side from the perimeter, then compare the two areas.",
            "A similar one: a 7 cm by 3 cm rectangle has an area of 21 sq cm. Its wire makes a 5 cm square of 25 sq cm, which is 4 sq cm more.",
        ]
        steps = [
            "Area of the rectangle = %d × %d = %d sq cm." % (L, Bd, rect_a),
            "Wire = 2 × (%d + %d) = %d cm, so the square's side = %d ÷ 4 = %d cm." % (L, Bd, per, per, side),
            "Area of the square = %d × %d = %d sq cm." % (side, side, sq),
            "Difference = %d − %d = %d sq cm." % (sq, rect_a, diff),
            "So the square encloses %s more." % ans,
        ]
        beats = [
            B("A wire makes a rectangle %d centimetres by %d centimetres, then a square. How much more area does the square hold?" % (L, Bd),
              W("q", "Rectangle %d cm × %d cm, same wire made into a square" % (L, Bd), "given", True),
              W("q2", "Extra area of the square = ?", label=True), rect(L, Bd, "cm", "area")),
            area_beat(L, Bd, "rectangle", "cm"),
            B("What stays the same when the wire is bent into a square?",
              ask=ASK(["the length of wire", "the area", "the longest side"], 0,
                      "It is the same piece of wire, so its length does not change. The area can change.", rot=k)),
            B("The wire's length is the rectangle's perimeter: 2 times, %d plus %d, is %d centimetres." % (L, Bd, per),
              W("s1", "2 × (%d + %d) = %d" % (L, Bd, per)), NOTE("s1", "= %d" % per, "wire")),
            B("The square's four equal sides: %d divided by 4 is %d. Its area: %d times %d is %d." % (per, side, side, side, sq),
              W("s2", "%d ÷ 4 = %d" % (per, side)), W("s3", "%d × %d = %d" % (side, side, sq))),
            B("The square holds %d minus %d, which is %d square centimetres more." % (sq, rect_a, diff),
              W("s4", "%d − %d = %d" % (sq, rect_a, diff)), W("ans", "Extra area = %s" % ans, "answer", True), MARK("ans", ans)),
            B("Sensible: for the same wire, a square always holds more than a long thin rectangle."),
        ]
        note = "Yes! The square is %d cm a side, so %d − %d = %d sq cm more." % (side, sq, rect_a, diff)
    return tpl, item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=("wire", L, Bd, tpl))


# ── 10. A rectangle from its perimeter ───────────────────────────────────────

def h_from_perimeter(rng, k):
    tpl = "ab"[k % 2]
    if tpl == "a":
        kk = rng.choice([2, 3, 4])
        Bd = rng.choice(range(3, 26))
        L = kk * Bd
        per = 2 * (L + Bd)
        area = L * Bd
        parts = 2 * (kk + 1)
        need(per // parts == Bd and (per // 2) - Bd == L, "sides from perimeter two ways")
        word = {2: "twice", 3: "three times", 4: "four times"}[kk]
        q = "The length of a rectangle is %s its breadth. Its perimeter is %d m. What is its area?" % (word, per)
        ans = sqm(area)
        half_b = per // (kk + 1)
        wrong = [(sqm(half_b * kk * half_b), "This shares the perimeter into %d parts. Going round, there are %d parts: two lengths and two breadths." % (kk + 1, parts)),
                 (sqm(per), "This is the perimeter, not the area."),
                 (sqm(Bd * Bd), "This is the breadth times itself. Area is length times breadth."),
                 (sqm(L * L), "This is the length times itself. Area is length times breadth.")]
        hints = [
            "Call the breadth 1 part. Then the length is %d parts." % kk,
            "Going round the rectangle: two lengths and two breadths make 2 × (%d + 1) parts." % kk,
            "A similar one: length twice the breadth and perimeter 30 m. Going round is 6 parts, so 1 part is 5 m: 10 m by 5 m, area 50 sq m.",
        ]
        steps = [
            "Perimeter = 2 × (%d + 1) = %d parts of the breadth." % (kk, parts),
            "Breadth = %d ÷ %d = %d m, length = %d × %d = %d m." % (per, parts, Bd, kk, Bd, L),
            "Area = %d × %d = %d sq m." % (L, Bd, area),
            "So the area is %s." % ans,
        ]
        beats = [
            B("A rectangle's length is %s its breadth, and its perimeter is %d metres. What is its area?" % (word, per),
              W("q", "Length = %d × breadth, perimeter %d m" % (kk, per), "given", True),
              W("q2", "Area = ?", label=True)),
            B("Call the breadth 1 part. Then the length is %d parts." % kk, W("l1", "breadth = 1 part, length = %d parts" % kk, label=True)),
            B("Going round the rectangle, how many parts is that?",
              ask=ASK(["%d parts" % parts, "%d parts" % (kk + 1), "%d parts" % (2 * kk)], 0,
                      "Going round we pass two lengths and two breadths: 2 times, %d plus 1." % kk, rot=k)),
            B("2 times, %d plus 1, is %d parts. They make %d metres, so 1 part is %d divided by %d, which is %d." % (kk, parts, per, per, parts, Bd),
              W("s1", "2 × (%d + 1) = %d" % (kk, parts)), W("s2", "%d ÷ %d = %d" % (per, parts, Bd))),
            B("So the breadth is %d metres and the length is %d times %d, which is %d metres." % (Bd, kk, Bd, L),
              W("s3", "%d × %d = %d" % (kk, Bd, L))),
            B("Area is length times breadth: %d times %d is %d square metres." % (L, Bd, area),
              W("s4", "%d × %d = %d" % (L, Bd, area)), W("ans", "Area = %s" % ans, "answer", True), MARK("ans", ans)),
            B("Check the perimeter: 2 times, %d plus %d, is %d. It matches." % (L, Bd, per), W("c1", "2 × (%d + %d) = %d" % (L, Bd, per))),
            B("So when one side is a number of times the other, count the parts all the way round."),
        ]
        note = "Yes! The rectangle is %d m by %d m, so its area is %d sq m." % (L, Bd, area)
        key = ("perA", kk, Bd)
    else:
        L = rng.choice(range(10, 61))
        Bd = rng.choice(range(5, 41))
        retry_unless(L > Bd)
        per = 2 * (L + Bd)
        area = L * Bd
        need(per // 2 - L == Bd, "breadth two ways")
        what = rng.choice(["garden", "field", "plot", "playground"])
        q = "The perimeter of a rectangular %s is %d m and its length is %d m. What is its area?" % (what, per, L)
        ans = sqm(area)
        wrong = [(sqm(L * (per - 2 * L)), "This takes away only one length. Going round there are two lengths and two breadths, so first halve the perimeter."),
                 (sqm(L * (per - L)) if per - L > 0 else sqm(per * L), "This takes the length from the whole perimeter. Halve the perimeter first."),
                 (sqm(per * L), "This multiplies the perimeter by the length."),
                 (sqm(L * L), "This takes the breadth to be the same as the length.")]
        hints = [
            "Half the perimeter is one length and one breadth.",
            "Half of %d m is one length plus one breadth. Take away the length to get the breadth." % per,
            "A similar one: perimeter 30 m and length 9 m. Half is 15 m, so the breadth is 6 m and the area 54 sq m.",
        ]
        steps = [
            "Length + breadth = %d ÷ 2 = %d m." % (per, per // 2),
            "Breadth = %d − %d = %d m." % (per // 2, L, Bd),
            "Area = %d × %d = %d sq m." % (L, Bd, area),
            "So the area is %s." % ans,
        ]
        beats = [
            B("A %s has a perimeter of %d metres and a length of %d metres. What is its area?" % (what, per, L),
              W("q", "Perimeter %d m, length %d m" % (per, L), "given", True), W("q2", "Area = ?", label=True)),
            B("For the area we need the breadth. Going round, the perimeter is two lengths and two breadths. So what is half the perimeter?",
              ask=ASK(["one length and one breadth", "two lengths", "the area"], 0,
                      "Half of two lengths and two breadths is one length and one breadth.", rot=k)),
            B("Half of %d is %d. That is one length plus one breadth." % (per, per // 2), W("s1", "%d ÷ 2 = %d" % (per, per // 2))),
            B("Take away the length: %d minus %d is %d. That is the breadth." % (per // 2, L, Bd), W("s2", "%d − %d = %d" % (per // 2, L, Bd))),
            B("Area is length times breadth: %d times %d is %d square metres." % (L, Bd, area),
              W("s3", "%d × %d = %d" % (L, Bd, area)), W("ans", "Area = %s" % ans, "answer", True), MARK("ans", ans)),
            B("Check the perimeter: 2 times, %d plus %d, is %d. It matches." % (L, Bd, per), W("c1", "2 × (%d + %d) = %d" % (L, Bd, per))),
            B("So from a perimeter, halve it first: that gives one length and one breadth."),
        ]
        note = "Yes! Half the perimeter is %d m, so the breadth is %d m and the area %d × %d = %d sq m." % (per // 2, Bd, L, Bd, area)
        key = ("perB", L, Bd)
    return tpl, item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=key)


# (type id, difficulty, how many, function)
TYPES = [
    ("path-outside", "Hard", 3, h_path_outside),
    ("path-inside", "Hard", 3, h_path_inside),
    ("crossing-roads", "Hard", 3, h_cross_roads),
    ("tiling", "Hard", 3, h_tiles),
    ("corner-squares", "Hard", 3, h_corner_squares),
    ("l-shaped-plot", "Hard", 3, h_l_shape),
    ("fencing", "Hard", 3, h_fencing),
    ("carpet", "Hard", 3, h_carpet),
    ("wire-into-square", "Hard", 3, h_wire),
    ("rectangle-from-perimeter", "Hard", 3, h_from_perimeter),
]
