"""Grade 4 Ratio & Proportion (gr4_ratio): new questions, IPM style.

Unitary questions are written as two short pair lines ("12 pens cost ₹ 180" / "20 pens cost ₹ ?")
followed by plain sums, the shape the ratio table reads; workers and days work out the total work
first; sharing in a ratio and "more girls than boys" use parts (the bar board).
"""
from lib import MARK, Q, W, beat, choose, need, pick, rupees, slip, wslip

NAMES = ["Riya", "Arjun", "Meera", "Kabir", "Isha", "Dev", "Anaya", "Rohan", "Sara", "Vihaan", "Tara", "Aarav"]


# ── R1: unitary (cost, distance, cloth) ──────────────────────────────────────

ITEMS = [("pens", "cost"), ("notebooks", "cost"), ("samosas", "cost"), ("mangoes", "cost"), ("erasers", "cost"), ("kg", "of rice costs")]


def r1(rng, level, i):
    item, verb = ITEMS[i % len(ITEMS)]
    unit = rng.randint(6, 45) if level != "Hard" else rng.randint(12, 95)
    a = rng.randint(3, 12)
    b = rng.randint(a + 2, a + 18) if i % 2 == 0 else rng.randint(2, max(2, a - 1))
    need(b != a and b != 1)
    ca, cb = a * unit, b * unit
    # Second way: compare the two amounts directly (cb / ca = b / a).
    assert cb * a == ca * b
    if item == "kg":
        know, ask_l = "%d kg of rice costs ₹ %d" % (a, ca), "%d kg of rice costs ₹ ?" % b
        q = "%d kg of rice costs ₹%d. At the same price, how much do %d kg of rice cost, in rupees?" % (a, ca, b)
        thing, one = "kilograms", "kilogram"
    else:
        know, ask_l = "%d %s cost ₹ %d" % (a, item, ca), "%d %s cost ₹ ?" % (b, item)
        q = "%d %s cost ₹%d. At the same rate, how much will %d %s cost, in rupees?" % (a, item, ca, b, item)
        thing, one = item, item[:-2] if item.endswith("oes") else item[:-1]
    ans = cb
    wrong = [
        slip("%d × %d" % (ca, b), "That multiplies the price of %d %s by %d: {sum}. Find the price of 1 first." % (a, thing, b)),
        wslip("%d + %d × 10" % (ca, b - a), "That adds 10 rupees for each extra one: {sum}. The price does not go up by a fixed 10. "
              "Find the price of 1, then multiply.") if b > a else
        wslip("%d − %d × 10" % (ca, a - b), "That takes off 10 rupees for each one fewer: {sum}. The price does not go down by a fixed 10. "
              "Find the price of 1, then multiply."),
        slip("%d × %d" % (b + 1, unit), "That is the price of %d: {sum}. Count again: we want %d." % (b + 1, b)),
        wslip("%d × %d" % (b - 1, unit), "That is the price of %d: {sum}. Count again: we want %d." % (b - 1, b)),
    ]
    hints = [
        "Find the price of 1 %s first." % one,
        "%d ÷ %d gives the price of 1. Then multiply by %d." % (ca, a, b),
        "A similar one: 4 pens cost ₹60, so 1 costs ₹15 and 7 cost ₹105.",
    ]
    steps = [
        "1 %s costs %d ÷ %d = ₹%d." % (one, ca, a, unit),
        "%d %s cost %d × %d = ₹%d." % (b, thing, b, unit, cb),
    ]
    beats = [
        beat(("%d kilograms of rice cost %d rupees. We want the cost of %d kilograms at the same price." % (a, ca, b)) if item == "kg" else
             ("%d %s cost %d rupees. We want the cost of %d at the same price." % (a, item, ca, b)),
             W("g1", know, tone="given", label=True), W("g2", ask_l, tone="given", label=True)),
        beat("We cannot jump straight from %d to %d. So we go through 1 first. How do we find the cost of 1 %s?" % (a, b, one),
             ask=choose("divide %d by %d" % (ca, a), ["multiply %d by %d" % (ca, a), "take %d from %d" % (a, ca)],
                        "%d rupees pays for %d. Share it into %d equal parts to find the cost of 1." % (ca, a, a))),
        beat("%d divided by %d is %d. So 1 %s costs %d rupees." % (ca, a, unit, one, unit), W("s1", "%d ÷ %d = %d" % (ca, a, unit))),
        beat("Now %d cost %d times as much. %d times %d is %d." % (b, b, unit, b, cb), W("s2", "%d × %d = %d" % (b, unit, cb))),
        beat("So %d %s cost %d rupees." % (b, thing, cb), W("ans", ask_l.replace("?", str(cb)), tone="answer", label=True), MARK("ans", str(cb))),
        beat("Here is the trap. %d times %d would be far too much, because %d rupees is the price of %d, not of 1." % (ca, b, ca, a)),
        beat("So: find the cost of one first, then multiply by how many you need."),
    ]
    return Q("unitary-cost", level, q, (str(ans), "Yes! 1 costs ₹%d, so %d cost %d × %d = ₹%d." % (unit, b, b, unit, cb)),
             wrong, hints, steps, beats, board="ratio")


# ── R2: map scales and steady speeds ─────────────────────────────────────────

def r2(rng, level, i):
    speed = i % 2 == 1
    if speed:
        t = rng.choice([2, 3, 4, 5])
        per = rng.randint(8, 25)
        d = t * per
        want = rng.randint(t + 1, t + 6)
        ans = want * per
        know, ask_l = "%d km in %d hours" % (d, t), "? km in %d hours" % want
        q = "A bus goes %d km in %d hours. At the same speed, how far does it go in %d hours, in kilometres?" % (d, t, want)
        one, what = "hour", "kilometres"
    else:
        c = rng.choice([2, 3, 4, 5])
        per = rng.choice([5, 10, 15, 20, 25, 50])
        k = c * per
        want = rng.randint(c + 2, c + 11)
        ans = want * per
        know, ask_l = "On the map: %d cm stands for %d km" % (c, k), "%d cm stands for ? km" % want
        q = "On a map, %d cm stands for %d km. Two towns are %d cm apart on the map. How far apart are they really, in kilometres?" % (c, k, want)
        one, what = "centimetre", "kilometres"
        d, t = k, c
    assert ans * t == want * d
    wrong = [
        slip("%d × %d" % (d, want), "That multiplies %d by %d: {sum}. But %d km goes with %d, not with 1. Find what 1 stands for first." % (d, want, d, t)),
        slip("%d × %d" % (want + 1, per), "That is one %s too many: {sum}. We want %d." % (one, want)),
        slip("%d + %d" % (d, want), "That adds the numbers: {sum}. Find what 1 %s stands for, then multiply." % one),
        wslip("%d × %d" % (want - 1, per), "That is one %s too few: {sum}. We want %d." % (one, want)),
    ]
    hints = ["Find what 1 %s stands for first." % one, "%d ÷ %d, then multiply by %d." % (d, t, want),
             "A similar one: 2 cm stands for 10 km, so 1 cm is 5 km and 7 cm is 35 km."]
    steps = ["1 %s: %d ÷ %d = %d km." % (one, d, t, per), "%d %ss: %d × %d = %d km." % (want, one, want, per, ans)]
    beats = [
        beat(("A bus goes %d kilometres in %d hours. How far does it go in %d hours, at the same speed?" % (d, t, want)) if speed else
             ("On a map, %d centimetres stands for %d kilometres. Two towns are %d centimetres apart on the map. How far apart are they really?" % (t, d, want)),
             W("g1", know, tone="given", label=True), W("g2", ask_l, tone="given", label=True)),
        beat("We know what %d %ss stand for. Let us find what 1 %s stands for. How?" % (t, one, one),
             ask=choose("divide %d by %d" % (d, t), ["multiply %d by %d" % (d, t), "add %d and %d" % (d, t)],
                        "%d kilometres go with %d %ss. Share them equally to find 1 %s." % (d, t, one, one))),
        beat("%d divided by %d is %d. So every %s is %d kilometres." % (d, t, per, one, per), W("s1", "%d ÷ %d = %d" % (d, t, per))),
        beat("We want %d %ss. %d times %d is %d." % (want, one, want, per, ans), W("s2", "%d × %d = %d" % (want, per, ans))),
        beat("So the answer is %d kilometres." % ans, W("ans", ask_l.replace("?", str(ans)), tone="answer", label=True), MARK("ans", str(ans))),
        beat("The trap is %d times %d. But %d kilometres goes with %d, not with 1. That is why we found 1 first." % (want, d, d, t)),
        beat("So find what 1 stands for, then multiply by how many you have."),
    ]
    return Q("map-or-speed", level, q, (str(ans), "Yes! 1 %s is %d km, and %d × %d = %d km." % (one, per, want, per, ans)),
             wrong, hints, steps, beats, board="ratio")


# ── R3: workers and days ─────────────────────────────────────────────────────

def r3(rng, level, i):
    job = pick(("r3", i), [("workers", "build a wall"), ("workers", "paint a school"), ("workers", "harvest a field"), ("workers", "lay a road")])
    who, task = job
    w1 = rng.randint(4, 24)
    d1 = rng.randint(4, 30)
    need(w1 != d1)
    work = w1 * d1
    divs = [w for w in range(2, 61) if work % w == 0 and w != w1 and work // w != d1 and work // w >= 2]
    need(divs)
    w2 = divs[rng.randrange(len(divs))]
    d2 = work // w2
    need(d2 != w1 and w2 != d1)
    # Second way: the product stays the same.
    assert w1 * d1 == w2 * d2
    q = "%d %s can %s in %d days. How many days will %d %s take to do the same work, working at the same rate?" % (w1, who, task, d1, w2, who)
    wrong = [
        wslip("%d × %d ÷ %d" % (d1, w2, w1), ("That makes more %s take more days: {sum}. More %s finish sooner, not later. "
                                             "This is not like buying more pens for more money." % (who, who)) if w2 > w1 else
              ("That makes fewer %s take fewer days: {sum}. Fewer %s take longer. Multiply to find the total work first." % (who, who)))
        or (str(d1), "%d days is how long %d %s take. %d %s need a different number of days: find the total work first, %d × %d." % (
            d1, w1, who, w2, who, w1, d1)),
        ("%d" % (d2 + 1), "Check it: %d × %d = %d, not %d." % (d2 + 1, w2, (d2 + 1) * w2, work)),
        wslip("%d − %d" % (d1, w2 - w1), "That takes away one day for each extra worker: {sum}. Find the total work first: %d × %d." % (w1, d1))
        if w2 > w1 else
        wslip("%d + %d" % (d1, w1 - w2), "That adds one day for each worker fewer: {sum}. Find the total work first: %d × %d." % (w1, d1)),
        slip("%d × %d" % (w1, d1), "That is the total work: {sum} days of work for one. Now share it among %d %s." % (w2, who)),
    ]
    hints = ["Will the job take more days or fewer with %d %s?" % (w2, who), "Total work: %d × %d days of work for one." % (w1, d1),
             "A similar one: 6 men take 10 days; 12 men take 60 ÷ 12 = 5 days."]
    steps = ["Total work: %d × %d = %d days of work for one." % (w1, d1, work), "%d %s: %d ÷ %d = %d days." % (w2, who, work, w2, d2)]
    beats = [
        beat("%d %s can %s in %d days. We want to know how many days %d %s need." % (w1, who, task, d1, w2, who),
             W("g1", "%d %s in %d days" % (w1, who, d1), tone="given", label=True), W("g2", "%d %s in ? days" % (w2, who), tone="given", label=True)),
        beat("%s %s this time. Will the job take more days, or fewer?" % ("More" if w2 > w1 else "Fewer", who),
             ask=choose("fewer days" if w2 > w1 else "more days", ["more days" if w2 > w1 else "fewer days", "the same days"],
                        "%s hands make %s work." % ("More" if w2 > w1 else "Fewer", "quicker" if w2 > w1 else "slower"))),
        beat("So when one number goes up, the other comes down. Think of the whole job as days of work for one. %d times %d is %d days of work." % (w1, d1, work),
             W("s1", "%d × %d = %d" % (w1, d1, work))),
        beat("Now share those %d days of work among %d %s. %d divided by %d is %d." % (work, w2, who, work, w2, d2),
             W("s2", "%d ÷ %d = %d" % (work, w2, d2))),
        beat("So %d %s need %d days." % (w2, who, d2), W("ans", "%d %s in %d days" % (w2, who, d2), tone="answer", label=True), MARK("ans", str(d2))),
        beat("Does it fit our guess? %d is %s than %d. Yes." % (d2, "fewer" if d2 < d1 else "more", d1)),
        beat("For workers and days: multiply to find the total work, then divide by the new number of workers."),
    ]
    return Q("workers-and-days", level, q, (str(d2), "Yes! %d × %d = %d days of work, and %d ÷ %d = %d." % (w1, d1, work, work, w2, d2)),
             wrong, hints, steps, beats, board="ratio")


# ── R4: share in a ratio ─────────────────────────────────────────────────────

def r4(rng, level, i):
    a, b = rng.choice([(2, 3), (3, 4), (3, 5), (4, 5), (2, 5), (5, 7), (4, 7), (3, 7)])
    part = rng.randint(12, 80) if level == "Hard" else rng.randint(5, 40)
    total = (a + b) * part
    n1, n2 = NAMES[i % len(NAMES)], NAMES[(i + 4) % len(NAMES)]
    money = i % 2 == 0
    which = "more" if i % 3 else "less"
    want_b = which == "more"
    share = (b if want_b else a) * part
    assert a * part + b * part == total
    if money:
        q = "%s and %s share %s in the ratio %d : %d. How much does %s get, in rupees?" % (n1, n2, rupees(total), a, b, n2 if want_b else n1)
    else:
        q = "%d marbles are shared between %s and %s in the ratio %d : %d. How many marbles does %s get?" % (total, n1, n2, a, b, n2 if want_b else n1)
    other = (a if want_b else b) * part
    k, k_other = (b, a) if want_b else (a, b)
    wrong = [
        slip("%d × %d" % (k_other, part), "That is the other person's share: {sum}. %s comes %s in the ratio, so %s gets %d parts." % (
            n2 if want_b else n1, "second" if want_b else "first", n2 if want_b else n1, k)),
        wslip("%d ÷ %d" % (total, k), "That divides by %d only: {sum}. Divide by all the parts, %d + %d = %d." % (k, a, b, a + b))
        or wslip("%d ÷ 2" % total, "That shares it equally: {sum}. The ratio %d : %d gives them different shares." % (a, b))
        or slip("%d × %d" % (k + 1, part), "That is one part too many: {sum}. %s gets %d parts." % (n2 if want_b else n1, k)),
        slip("%d ÷ %d" % (total, a + b), "That is one part: {sum}. %s gets %d parts." % (n2 if want_b else n1, k)),
        slip("%d × %d" % (k + 1, part), "That is one part too many: {sum}. %s gets %d parts." % (n2 if want_b else n1, k)),
    ]
    hints = ["How many equal parts are there in all?", "%d + %d parts. Find one part, then %s's parts." % (a, b, n2 if want_b else n1),
             "A similar one: share 40 in the ratio 3 : 5: 8 parts of 5, so the shares are 15 and 25."]
    steps = ["Parts: %d + %d = %d." % (a, b, a + b), "One part: %d ÷ %d = %d." % (total, a + b, part),
             "%s: %d × %d = %d." % (n2 if want_b else n1, b if want_b else a, part, share)]
    name_w = n2 if want_b else n1
    beats = [
        beat("%d is shared in the ratio %d to %d. We want %s's share." % (total, a, b, name_w),
             W("g1", "%s : %s = %d : %d" % (n1, n2, a, b), tone="given", label=True),
             W("g2", "Total %s. %s = ?" % (rupees(total) if money else "%d marbles" % total, name_w), tone="given", label=True)),
        beat("A ratio of %d to %d means the whole lot is cut into equal parts. %s gets %d parts and %s gets %d. How many parts altogether?" % (a, b, n1, a, n2, b),
             ask=choose(str(a + b), [str(b), str(b - a) if b - a > 1 else str(a * b)], "%d parts and %d parts make %d parts." % (a, b, a + b))),
        beat("%d plus %d is %d equal parts." % (a, b, a + b), W("s1", "%d + %d = %d" % (a, b, a + b))),
        beat("Share %d into %d equal parts. %d divided by %d is %d. One part is %d." % (total, a + b, total, a + b, part, part),
             W("s2", "%d ÷ %d = %d" % (total, a + b, part))),
        beat("%s has %d parts of %d each. %d times %d is %d." % (name_w, b if want_b else a, part, b if want_b else a, part, share),
             W("s3", "%d × %d = %d" % (b if want_b else a, part, share)), W("ans", "%s = %d" % (name_w, share), tone="answer", label=True), MARK("ans", str(share))),
        beat("Check: the other share is %d parts, which is %d. And %d plus %d is %d. Nothing is lost." % (a if want_b else b, other, share, other, total),
             W("c", "%d + %d = %d" % (share, other, total))),
        beat("For sharing in a ratio: add the parts, find one part, then multiply by the parts you need."),
    ]
    return Q("share-in-ratio", level, q, (str(share), "Yes! %d parts of %d, so %s gets %d × %d = %d." % (a + b, part, name_w, b if want_b else a, part, share)),
             wrong, hints, steps, beats, board="bar")


# ── R5: a ratio and a difference ─────────────────────────────────────────────

def r5(rng, level, i):
    a, b = rng.choice([(3, 5), (4, 7), (5, 8), (2, 5), (5, 9), (3, 4), (7, 9)])
    part = rng.randint(3, 15)
    diff = (b - a) * part
    boys, girls = a * part, b * part
    kind = ["total", "girls", "total", "boys"][i % 4]
    ans = {"total": boys + girls, "girls": girls, "boys": boys}[kind]
    assert girls - boys == diff and girls * a == boys * b
    ask_w = {"total": "How many children are there in the class?", "girls": "How many girls are there?", "boys": "How many boys are there?"}[kind]
    q = "In a class, the ratio of boys to girls is %d : %d. There are %d more girls than boys. %s" % (a, b, diff, ask_w)
    k = {"total": a + b, "girls": b, "boys": a}[kind]
    wrong = [
        slip("%d × %d" % (k, diff), "That takes the %d extra girls as 1 part: {sum}. They are %d parts. Find one part first: %d ÷ %d." % (
            diff, b - a, diff, b - a)),
        slip("%d × %d" % (a, part), "That is the number of boys: {sum}.") if kind != "boys" else
        slip("%d × %d" % (b, part), "That is the number of girls: {sum}."),
        slip("%d + %d + %d" % (a, b, diff), "That adds the ratio numbers to %d: {sum}. The ratio numbers are parts, not children." % diff),
        slip("%d × %d" % (k + 1, part), "That is one part too many: {sum}. The answer is %d parts." % k),
    ]
    hints = ["The girls have %d parts and the boys %d. How many parts more do the girls have?" % (b, a),
             "Those extra parts are the %d extra girls. Find one part." % diff,
             "A similar one: 2 : 3 with 5 more girls: 1 part = 5, so 10 boys and 15 girls."]
    steps = ["The girls have %d − %d = %d parts more than the boys." % (b, a, b - a),
             "%d parts = %d, so one part = %d ÷ %d = %d." % (b - a, diff, diff, b - a, part)]
    if kind == "total":
        steps.append("All %d parts: %d × %d = %d children." % (a + b, a + b, part, ans))
    else:
        steps.append("%s: %d × %d = %d." % (kind.capitalize(), a if kind == "boys" else b, part, ans))
    beats = [
        beat("Boys to girls is %d to %d, and there are %d more girls than boys." % (a, b, diff),
             W("g1", "Boys : girls = %d : %d" % (a, b), tone="given", label=True),
             W("g2", "Girls − boys = %d. %s = ?" % (diff, {"total": "All", "girls": "Girls", "boys": "Boys"}[kind]), tone="given", label=True)),
        beat("The boys are %d parts and the girls are %d of the same parts. How many parts more do the girls have?" % (a, b),
             ask=choose(str(b - a), [str(a + b), str(b)], "%d parts take away %d parts leaves %d parts." % (b, a, b - a))),
        beat("%d take away %d is %d parts. Those %d parts are the %d extra girls." % (b, a, b - a, b - a, diff), W("s1", "%d − %d = %d" % (b, a, b - a))),
        beat("So one part is %d divided by %d, which is %d." % (diff, b - a, part), W("s2", "%d ÷ %d = %d" % (diff, b - a, part))),
    ]
    if kind == "total":
        beats.append(beat("All the children are %d plus %d, which is %d parts. %d times %d is %d." % (a, b, a + b, a + b, part, ans),
                          W("s3", "%d + %d = %d" % (a, b, a + b)), W("s4", "%d × %d = %d" % (a + b, part, ans)),
                          W("ans", "All = %d" % ans, tone="answer", label=True), MARK("ans", str(ans))))
    else:
        k = a if kind == "boys" else b
        beats.append(beat("The %s are %d parts. %d times %d is %d." % (kind, k, k, part, ans),
                          W("s3", "%d × %d = %d" % (k, part, ans)), W("ans", "%s = %d" % (kind.capitalize(), ans), tone="answer", label=True), MARK("ans", str(ans))))
    beats += [
        beat("Check: %d boys and %d girls. %d minus %d is %d more girls. It fits." % (boys, girls, girls, boys, diff),
             W("c1", "%d × %d = %d" % (a, part, boys)) if kind != "boys" else W("c1", "%d × %d = %d" % (b, part, girls)),
             W("c2", "%d − %d = %d" % (girls, boys, diff))),
        beat("When you know a difference, match it to the difference in parts. That gives one part."),
    ]
    return Q("ratio-and-difference", level, q, (str(ans), "Yes! One part is %d ÷ %d = %d, so the answer is %d." % (diff, b - a, part, ans)),
             wrong, hints, steps, beats, board="bar")


# ── R6: keeping a recipe the same ────────────────────────────────────────────

def r6(rng, level, i):
    a_item, b_item = pick(("r6", i), [("pulp", "milk"), ("rice", "water"), ("sugar", "flour"), ("juice", "water")])
    a = rng.randint(2, 6)
    u = rng.randint(2, 6)
    b = a * u
    want = rng.randint(a + 2, a + 12)
    ans = want * u
    # Second way: scale the whole recipe.
    assert ans * a == want * b
    what = {"pulp": "a mango drink", "rice": "khichdi", "sugar": "laddoos", "juice": "lemonade"}[a_item]
    q = "To make %s, %d cups of %s are mixed with %d cups of %s. How many cups of %s are needed for %d cups of %s?" % (
        what, a, a_item, b, b_item, b_item, want, a_item)
    wrong = [
        slip("%d + %d" % (b, want - a), "That adds %d to both: {sum}. Adding the same number to both does not keep the taste. "
             "Each cup of %s needs %d cups of %s." % (want - a, a_item, u, b_item)),
        slip("%d × %d" % (want, b), "That multiplies by %d: {sum}. But %d cups of %s go with %d cups of %s, not with 1." % (b, b, b_item, a, a_item)),
        slip("%d × %d" % (want + 1, u), "That is enough for %d cups of %s: {sum}." % (want + 1, a_item)),
        slip("%d × %d" % (want - 1, u), "That is enough for only %d cups of %s: {sum}." % (want - 1, a_item)),
    ]
    hints = ["How many cups of %s go with 1 cup of %s?" % (b_item, a_item), "%d ÷ %d, then multiply by %d." % (b, a, want),
             "A similar one: 2 cups rice with 6 cups water; 5 cups rice need 5 × 3 = 15 cups water."]
    steps = ["1 cup of %s goes with %d ÷ %d = %d cups of %s." % (a_item, b, a, u, b_item),
             "%d cups of %s need %d × %d = %d cups of %s." % (want, a_item, want, u, ans, b_item)]
    beats = [
        beat("%d cups of %s go with %d cups of %s. How much %s for %d cups of %s?" % (a, a_item, b, b_item, b_item, want, a_item),
             W("g1", "%d cups %s with %d cups %s" % (a, a_item, b, b_item), tone="given", label=True),
             W("g2", "%d cups %s with ? cups %s" % (want, a_item, b_item), tone="given", label=True)),
        beat("To keep the same taste, every cup of %s must bring the same amount of %s. How do we find the %s for 1 cup?" % (a_item, b_item, b_item),
             ask=choose("divide %d by %d" % (b, a), ["take %d from %d" % (a, b), "multiply %d by %d" % (b, a)],
                        "%d cups of %s are shared over %d cups of %s. Divide to find 1 cup's share." % (b, b_item, a, a_item))),
        beat("%d divided by %d is %d. So 1 cup of %s goes with %d cups of %s." % (b, a, u, a_item, u, b_item), W("s1", "%d ÷ %d = %d" % (b, a, u))),
        beat("For %d cups of %s we need %d times as much. %d times %d is %d." % (want, a_item, want, want, u, ans), W("s2", "%d × %d = %d" % (want, u, ans))),
        beat("So we need %d cups of %s." % (ans, b_item), W("ans", "%d cups %s with %d cups %s" % (want, a_item, ans, b_item), tone="answer", label=True), MARK("ans", str(ans))),
        beat("The trap is to add: %d more cups of %s does not mean %d more cups of %s. A recipe grows by multiplying." % (want - a, a_item, want - a, b_item)),
        beat("To keep a mix the same, find what goes with 1, then multiply."),
    ]
    return Q("recipe", level, q, (str(ans), "Yes! 1 cup of %s needs %d cups of %s, so %d cups need %d." % (a_item, u, b_item, want, ans)),
             wrong, hints, steps, beats, board="ratio")


PLAN = [
    (r1, ["Easy", "Medium", "Medium", "Hard", "Medium", "Hard"]),
    (r2, ["Medium", "Medium", "Hard"]),
    (r3, ["Medium", "Hard", "Medium", "Hard"]),
    (r4, ["Medium", "Hard", "Medium", "Hard"]),
    (r5, ["Hard", "Medium", "Hard", "Hard"]),
    (r6, ["Easy", "Medium", "Medium"]),
]
