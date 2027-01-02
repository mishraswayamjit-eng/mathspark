"""Grade 4 Age Problems (gr4_ages): new questions, IPM style.

Ages moved together through time (everyone grows older by the same years), "so many times as old"
with blocks, a sum and a difference, and "in how many years will a father be twice as old". The
lessons write the facts as given lines ("Arjun = 27 years, Riya = 28 years" / "Sum after 10
years = ?") and work in plain sums: the bar board reads the blocks, and the last line with two or
more steps is one the expressions board can work out.
"""
from lib import MARK, Q, W, beat, choose, need, pick, slip, wslip

NAMES = ["Riya", "Arjun", "Meera", "Kabir", "Isha", "Dev", "Anaya", "Rohan", "Sara", "Vihaan", "Tara", "Aarav"]


# ── A1: a group's total age, some years on or back ───────────────────────────

def a1(rng, level, i):
    n = rng.choice([3, 4, 5]) if level == "Hard" else rng.choice([2, 3])
    ages = [rng.randint(6, 45) for _ in range(n)]
    S = sum(ages)
    y = rng.randint(3, 9)
    later = i % 2 == 0
    need(later or min(ages) > y)
    ans = S + n * y if later else S - n * y
    # Second way: move each age, then add.
    assert sum(a + y if later else a - y for a in ages) == ans
    who = {2: "two friends", 3: "three children", 4: "four sisters", 5: "five cousins"}[n]
    q = "The ages of %s add up to %d years. What will their ages add up to after %d years?" % (who, S, y) if later else \
        "The ages of %s add up to %d years today. What did their ages add up to %d years ago?" % (who, S, y)
    sign = "+" if later else "−"
    expr_t = " %s ".join([str(S)] + [str(y)] * n) % tuple([sign] * n)
    back = "−" if later else "+"
    wrong = [
        slip("%d %s %d" % (S, sign, y), "That moves only one age: {sum}. Each of the %d grows %s by %d years." % (n, "older" if later else "younger", y)),
        wslip("%d %s %d × %d" % (S, back, n, y), "That goes the other way in time: {sum}. %s means ages go %s." % (
            "After" if later else "Ago", "up" if later else "down")),
        wslip("%d %s %d × %d" % (S, sign, n - 1, y), "That moves only %d of the ages: {sum}. Count the people again: there are %d of them." % (n - 1, n)),
        (str(S), "%d is the total %s. The total changes: every age moves by %d years." % (S, "now" if later else "today", y)),
    ]
    hints = ["Every one of them grows %s by %d years." % ("older" if later else "younger", y),
             "There are %d people, so the total changes by %d, %d times." % (n, y, n),
             "A similar one: 3 children's ages add to 20; after 2 years they add to 20 + 2 + 2 + 2 = 26."]
    steps = ["Each of the %d ages %s by %d." % (n, "goes up" if later else "goes down", y),
             "Total change: %d × %d = %d." % (n, y, n * y),
             "New total: %s = %d." % (expr_t, ans)]
    beats = [
        beat("%s. Their ages add up to %d. We go %d years %s." % (who.capitalize(), S, y, "ahead" if later else "back"),
             W("g1", "%d people, sum of ages = %d years" % (n, S), tone="given", label=True),
             W("g2", "Sum %s %d years = ?" % ("after" if later else "before", y), tone="given", label=True)),
        beat("How much older does each one get in %d years?" % y if later else "How much younger was each one %d years ago?" % y,
             ask=choose("%d years each" % y, ["%d years in all" % y, "%d years each" % (n * y)],
                        "Every person has the same number of birthdays. Each age moves by %d." % y)),
        beat("Every one of the %d ages %s by %d. So the total %s by %d, %d times." % (n, "goes up" if later else "goes down", y, "goes up" if later else "goes down", y, n),
             W("s1", "%d × %d = %d" % (n, y, n * y))),
        beat("All in one line: start from %d and %s %d for each person." % (S, "add" if later else "take away", y),
             W("ans", "%s = %d" % (expr_t, ans), tone="answer"), MARK("ans", str(ans))),
        beat("So their ages %s %d. The trap is to %s %d only once." % ("will add up to" if later else "added up to", ans, "add" if later else "take away", y)),
        beat("When time passes, everyone in the sum moves. %d people means the years are counted %d times." % (n, n)),
    ]
    return Q("group-total-moves", level, q, (str(ans), "Yes! %s = %d." % (expr_t, ans)), wrong, hints, steps, beats, board="bar")


# ── A2: so many times as old, and their sum ──────────────────────────────────

def a2(rng, level, i):
    k = rng.randint(2, 6)
    child = rng.randint(5, 14)
    adult = k * child
    need(adult <= 80)
    S = child + adult
    pair = pick(("a2", i), [("father", "son"), ("mother", "daughter"), ("grandmother", "granddaughter"), ("uncle", "nephew")])
    big, small = pair
    ask_big = i % 3 == 2
    ans = adult if ask_big else child
    assert ans in (S // (k + 1), k * S // (k + 1)) and S % (k + 1) == 0
    q = "A %s is %d times as old as his %s. Their ages add up to %d years. How old is the %s?" % (big, k, small, S, big if ask_big else small)
    if big in ("mother", "grandmother"):
        q = q.replace("his", "her")
    equal = wslip("%d ÷ 2" % S, "That shares the total equally: {sum}. But the %s is %d times as old as the %s." % (big, k, small))
    if ask_big:
        first = equal or (str(S), "%d is both ages added together. The %s is %d of the %d blocks." % (S, big, k, k + 1))
        other = slip("%d ÷ %d" % (S, k + 1), "That is the %s's age: {sum}. The question asks for the %s." % (small, big))
        check = ("%d" % (ans + 1), "Check it: %d + %d = %d, not %d." % (ans + 1, child, ans + 1 + child, S))
    else:
        first = (wslip("%d ÷ %d" % (S, k), "That shares the total into %d blocks: {sum}. But the %s is 1 block and the %s is %d, so there are %d blocks." % (
            k, small, big, k, k + 1))
                 or equal
                 or wslip("%d − %d" % (S, k + 1), "That takes away %d instead of sharing into %d blocks: {sum}. Share the total into equal blocks." % (k + 1, k + 1)))
        other = slip("%d × %d" % (k, child), "That is the %s's age: {sum}. The question asks for the %s." % (big, small))
        check = ("%d" % (ans + 1), "Check it: %d × %d = %d, not %d." % (ans + 1, k + 1, (ans + 1) * (k + 1), S))
    wrong = [
        first,
        other,
        slip("%d − %d" % (S, k), "That takes away %d: {sum}. Taking away %d does not work. Share the total into equal blocks." % (k, k)),
        check,
    ]
    hints = ["Think of the %s's age as 1 block. The %s is %d blocks." % (small, big, k),
             "How many blocks in all? Share %d among them." % S,
             "A similar one: father 3 times as old, sum 48: 4 blocks of 12, so the son is 12."]
    steps = ["The %s is 1 block, the %s %d blocks: %d + 1 = %d blocks." % (small, big, k, k, k + 1),
             "One block: %d ÷ %d = %d years." % (S, k + 1, child),
             ("The %s is %d × %d = %d." % (big, k, child, adult)) if ask_big else ("The %s is %d." % (small, child))]
    beats = [
        beat("A %s is %d times as old as the %s. Their ages add up to %d. How old is the %s?" % (big, k, small, S, big if ask_big else small),
             W("g1", "A %s is %d times as old as the %s" % (big, k, small), tone="given", label=True),
             W("g2", "Their ages add up to %d. The %s = ?" % (S, big if ask_big else small), tone="given", label=True)),
        beat("Think of the %s's age as 1 block. The %s is %d times as old, so %d of the same blocks. How many blocks altogether?" % (small, big, k, k),
             ask=choose(str(k + 1), [str(k), str(k * 2) if k * 2 != k + 1 else str(k + 2)], "%d blocks and 1 block make %d blocks. Do not forget the %s's own block." % (k, k + 1, small))),
        beat("1 plus %d is %d blocks. This is the trap: do not forget the %s's own block." % (k, k + 1, small), W("s1", "1 + %d = %d" % (k, k + 1))),
        beat("The %d blocks add up to %d. So one block is %d divided by %d, which is %d." % (k + 1, S, S, k + 1, child),
             W("s2", "%d ÷ %d = %d" % (S, k + 1, child))),
    ]
    if ask_big:
        beats.append(beat("The %s is %d blocks. %d times %d is %d." % (big, k, k, child, adult),
                          W("s3", "%d × %d = %d" % (k, child, adult)), W("ans", "The %s is %d years old" % (big, adult), tone="answer", label=True), MARK("ans", str(adult))))
        beats.append(beat("Check: %d plus %d is %d. It fits." % (child, adult, S), W("c", "%d + %d = %d" % (child, adult, S))))
    else:
        beats.append(beat("The %s is one block. So the %s is %d years old." % (small, small, child),
                          W("ans", "The %s is %d years old" % (small, child), tone="answer", label=True), MARK("ans", str(child))))
        beats.append(beat("Check: the %s is %d times %d, which is %d. And %d plus %d is %d. It fits." % (big, k, child, adult, child, adult, S),
                          W("c1", "%d × %d = %d" % (k, child, adult)), W("c2", "%d + %d = %d" % (child, adult, S))))
    beats.append(beat("So when one age is so many times another, draw blocks, count them all, and share the total."))
    return Q("times-as-old-sum", level, q, (str(ans), "Yes! %d blocks of %d years: the %s is %d and the %s is %d." % (k + 1, child, small, child, big, adult)),
             wrong, hints, steps, beats, board="bar")


# ── A3: times as old now, the sum some years on ──────────────────────────────

def a3(rng, level, i):
    k = rng.randint(3, 6)
    child = rng.randint(4, 12)
    adult = k * child
    y = rng.randint(3, 10)
    S_later = child + adult + 2 * y
    need(adult <= 75)
    pair = pick(("a3", i), [("mother", "daughter", "her"), ("father", "son", "his"), ("aunt", "niece", "her")])
    big, small, pos = pair
    # Second way: step the two ages forward and add.
    assert (child + y) + (adult + y) == S_later
    q = "A %s is %d times as old as %s %s. In %d years, their ages will add up to %d years. How old is the %s now?" % (big, k, pos, small, y, S_later, small)
    S_now = S_later - 2 * y
    wrong = [
        wslip("(%d − %d) ÷ %d" % (S_later, y, k + 1), "That takes %d away only once: {sum}. Both of them grow %d years older, so take %d away twice." % (y, y, y))
        or wslip("%d ÷ %d" % (S_now, k), "That shares %d into %d blocks: {sum}. The %s is 1 block and the %s is %d, so there are %d blocks." % (
            S_now, k, small, big, k, k + 1))
        or ("%d" % (child + 1), "Check it: %d + %d × %d = %d, not %d." % (child + 1, k, child + 1, (k + 1) * (child + 1), S_now)),
        wslip("%d ÷ %d" % (S_later, k + 1), "%d is their sum in %d years, not now: {sum}. Bring it back to today first." % (S_later, y)),
        slip("%d + %d" % (child, y), "That is the %s's age in %d years: {sum}. The question asks for now." % (small, y)),
        slip("%d × %d" % (k, child), "That is the %s's age now: {sum}." % big),
    ]
    hints = ["One clue is about today, the other about %d years from now. Bring the sum back to today." % y,
             "Both of them are %d years older then, so take %d away twice." % (y, y),
             "A similar one: mother 5 times as old; in 6 years the sum is 60: today 48, 6 blocks of 8."]
    steps = ["Sum today: %d − %d − %d = %d." % (S_later, y, y, S_now),
             "Blocks: 1 + %d = %d." % (k, k + 1),
             "The %s: %d ÷ %d = %d." % (small, S_now, k + 1, child)]
    beats = [
        beat("A %s is %d times as old as the %s. In %d years, their ages will add up to %d. How old is the %s now?" % (big, k, small, y, S_later, small),
             W("g1", "A %s is %d times as old as the %s" % (big, k, small), tone="given", label=True),
             W("g2", "In %d years their ages add up to %d" % (y, S_later), tone="given", label=True),
             W("g3", "The %s now = ?" % small, tone="given", label=True)),
        beat("In %d years they add up to %d. So what do they add up to today?" % (y, S_later),
             ask=choose(str(S_now), [str(S_later - y), str(S_later + 2 * y)], "Both of them are %d years older then. So take %d away twice: once for each." % (y, y))),
        beat("%d, minus %d, minus %d, is %d. Two people, so the %d comes off twice." % (S_later, y, y, S_now, y),
             W("s1", "%d − %d − %d = %d" % (S_later, y, y, S_now))),
        beat("Today the %s is 1 block and the %s is %d blocks. That is %d blocks." % (small, big, k, k + 1), W("s2", "1 + %d = %d" % (k, k + 1))),
        beat("%d blocks make %d. %d divided by %d is %d. The %s is one block." % (k + 1, S_now, S_now, k + 1, child, small),
             W("s3", "%d ÷ %d = %d" % (S_now, k + 1, child)), W("ans", "The %s is %d years old now" % (small, child), tone="answer", label=True), MARK("ans", str(child))),
        beat("Check: the %s is %d times %d, which is %d. In %d years they are %d and %d, and together that is %d." % (
            big, k, child, adult, y, child + y, adult + y, S_later),
            W("c1", "%d × %d = %d" % (k, child, adult)), W("c2", "%d + %d = %d" % (child + y, adult + y, S_later))),
        beat("So bring the sum to the same time as the other clue. Then use blocks."),
    ]
    return Q("times-as-old-later-sum", level, q, (str(child), "Yes! Today they add up to %d, which is %d blocks of %d." % (S_now, k + 1, child)),
             wrong, hints, steps, beats, board="bar")


# ── A4: the sum and the difference ───────────────────────────────────────────

def a4(rng, level, i):
    n1, n2 = NAMES[i % len(NAMES)], NAMES[(i + 3) % len(NAMES)]
    young = rng.randint(5, 30)
    gap = rng.randint(2, 30)
    old = young + gap
    S = young + old
    ask_old = i % 2 == 1
    ans = old if ask_old else young
    assert (S - gap) % 2 == 0 and (S - gap) // 2 == young and (S + gap) // 2 == old
    q = "The ages of %s and %s add up to %d years. %s is %d years older than %s. How old is %s?" % (n1, n2, S, n2, gap, n1, n2 if ask_old else n1)
    expr_t = "(%d + %d) ÷ 2" % (S, gap) if ask_old else "(%d − %d) ÷ 2" % (S, gap)
    wrong = [
        wslip("%d ÷ 2" % S, "Half of %d would make them the same age: {sum}. But %s is %d years older." % (S, n2, gap))
        or (str(gap), "%d is how many years older %s is than %s, not an age. Take it away from %d, then halve." % (gap, n2, n1, S)),
        slip("%d − %d" % (S, gap), "That is two lots of %s's age: {sum}. Halve it." % n1),
        slip("(%d − %d) ÷ 2" % (S, gap), "That is %s's age: {sum}." % n1) if ask_old else
        slip("(%d + %d) ÷ 2" % (S, gap), "That is %s's age: {sum}." % n2),
        wslip("%d ÷ 2 + %d" % (S, gap), "That halves %d first and then adds all %d years: {sum}. Take the difference away before halving." % (S, gap)) if ask_old else
        wslip("%d ÷ 2 − %d" % (S, gap), "That halves %d first and then takes away all %d years: {sum}. Take the difference away before halving." % (S, gap)),
        (str(gap), "%d is how many years older %s is than %s, not an age. Take it away from %d, then halve." % (gap, n2, n1, S)),
    ]
    hints = ["If %s were not older, the two ages would be equal." % n2,
             "Take the %d extra years away from %d, then halve." % (gap, S),
             "A similar one: sum 30, difference 6: (30 − 6) ÷ 2 = 12 and 18."]
    steps = ["Without the %d extra years: %d − %d = %d, two equal ages." % (gap, S, gap, S - gap),
             "%s: %d ÷ 2 = %d." % (n1, S - gap, young),
             ("%s: %d + %d = %d." % (n2, young, gap, old)) if ask_old else ("So %s is %d." % (n1, young))]
    beats = [
        beat("%s and %s's ages add up to %d. %s is %d years older. How old is %s?" % (n1, n2, S, n2, gap, n2 if ask_old else n1),
             W("g1", "%s + %s = %d years" % (n1, n2, S), tone="given", label=True),
             W("g2", "%s is %d years older. %s = ?" % (n2, gap, n2 if ask_old else n1), tone="given", label=True)),
        beat("Picture two bars. %s's bar is longer by %d. If we cut those %d years off, what is left?" % (n2, gap, gap),
             ask=choose("two equal bars", ["one bar", "three bars"], "Without the extra %d years, %s's bar is as long as %s's. Two equal bars." % (gap, n2, n1))),
        beat("%d take away %d is %d. That is two equal bars." % (S, gap, S - gap), W("s1", "%d − %d = %d" % (S, gap, S - gap))),
        beat("Half of %d is %d. So %s is %d." % (S - gap, young, n1, young), W("s2", "%d ÷ 2 = %d" % (S - gap, young))),
    ]
    if ask_old:
        beats.append(beat("%s is %d years older: %d plus %d is %d." % (n2, gap, young, gap, old), W("s3", "%d + %d = %d" % (young, gap, old))))
        beats.append(beat("There is a short way too: add the difference and halve. In one line:",
                          W("ans", "%s = %d" % (expr_t, old), tone="answer"), MARK("ans", str(old))))
    else:
        beats.append(beat("In one line: take the difference away, then halve.", W("ans", "%s = %d" % (expr_t, young), tone="answer"), MARK("ans", str(young))))
    beats += [
        beat("Check: %d plus %d is %d, and %d minus %d is %d. Both clues fit." % (young, old, S, old, young, gap),
             W("c1", "%d + %d = %d" % (young, old, S)), W("c2", "%d − %d = %d" % (old, young, gap))),
        beat("Sum and difference: take the difference away and halve for the younger one; add it and halve for the older one."),
    ]
    return Q("sum-and-difference", level, q, (str(ans), "Yes! %s = %d." % (expr_t, ans)), wrong, hints, steps, beats, board="expr")


# ── A5: in how many years will the father be twice as old? ───────────────────

def a5(rng, level, i):
    son = rng.randint(4, 15)
    gap = rng.randint(20, 35)
    need(gap > son)
    father = son + gap
    yrs = gap - son
    # Second way: step year by year.
    t = 0
    while father + t != 2 * (son + t):
        t += 1
    assert t == yrs
    pair = pick(("a5", i), [("father", "son", "Kabir"), ("mother", "daughter", "Isha"), ("uncle", "nephew", "Dev")])
    big, small, nm = pair
    q = "%s is %d years old and %s %s is %d. In how many years will the %s be twice as old as %s?" % (
        nm, son, "his" if small != "daughter" else "her", big, father, big, nm)
    expr_t = "%d − %d − %d" % (father, son, son)
    wrong = [
        slip("%d − %d" % (father, son), "That is the gap between their ages: {sum}. The gap stays the same, and it must become %s's age." % nm),
        wslip("%d ÷ 2 − %d" % (father, son), "That finds when %s reaches half of the %s's age now: {sum}. But both of them grow older." % (nm, big))
        or (str(son), "%d is %s's age now, not a number of years." % (son, nm)),
        ("%d" % (yrs + 1), "Check it: in %d years %s is %d + %d = %d and the %s is %d + %d = %d. And %d × 2 = %d, not %d." % (
            yrs + 1, nm, son, yrs + 1, son + yrs + 1, big, father, yrs + 1, father + yrs + 1, son + yrs + 1, 2 * (son + yrs + 1), father + yrs + 1)),
    ]
    hints = ["The gap between their ages never changes. What is it?",
             "When the %s is twice as old, the gap is equal to %s's age then." % (big, nm),
             "A similar one: son 10, father 34: gap 24, so the son must be 24: in 14 years."]
    steps = ["The gap: %d − %d = %d years, always." % (father, son, gap),
             "Twice as old means the gap equals %s's age: %s must be %d." % (nm, nm, gap),
             "Years from now: %d − %d = %d." % (gap, son, yrs)]
    beats = [
        beat("%s is %d and the %s is %d. When will the %s be twice as old as %s?" % (nm, son, big, father, big, nm),
             W("g1", "%s = %d years, %s = %d years" % (nm, son, big, father), tone="given", label=True),
             W("g2", "%s twice as old in ? years" % big.capitalize(), tone="given", label=True)),
        beat("First, the gap between their ages. %d minus %d is %d. Every birthday adds 1 to both, so this gap never changes." % (father, son, gap),
             W("s1", "%d − %d = %d" % (father, son, gap))),
        beat("Twice as old means the %s's age is two of %s's ages. So the gap between them is exactly one of %s's ages. How old must %s be then?" % (big, nm, nm, nm),
             ask=choose(str(gap), [str(father), str(2 * son)], "The gap is %d and it never changes. When it equals %s's age, the %s is twice as old." % (gap, nm, big))),
        beat("So %s must be %d. %s is %d now, so that is %d take away %d years from now." % (nm, gap, nm, son, gap, son),
             W("s2", "%d − %d = %d" % (gap, son, yrs))),
        beat("All in one line:", W("ans", "%s = %d" % (expr_t, yrs), tone="answer"), MARK("ans", str(yrs))),
        beat("Check: in %d years %s is %d and the %s is %d. And %d times 2 is %d. Twice as old!" % (
            yrs, nm, son + yrs, big, father + yrs, son + yrs, 2 * (son + yrs)),
            W("c1", "%d + %d = %d" % (son, yrs, son + yrs)), W("c2", "%d + %d = %d" % (father, yrs, father + yrs)),
            W("c3", "%d × 2 = %d" % (son + yrs, 2 * (son + yrs)))),
        beat("The gap between two ages never changes. Use it, and twice-as-old questions become one take-away."),
    ]
    return Q("twice-as-old-when", level, q, (str(yrs), "Yes! The gap is %d, so %s must be %d: that is in %d years." % (gap, nm, gap, yrs)),
             wrong, hints, steps, beats, board="expr")


# ── A6: the age at a birth is the gap ────────────────────────────────────────

def a6(rng, level, i):
    pair = pick(("a6", i), [("mother", "daughter", "her"), ("father", "son", "his"), ("aunt", "niece", "her")])
    big, small, pos = pair
    gap = rng.randint(22, 34)
    child = rng.randint(4, 16)
    adult = child + gap
    S = child + adult
    ask_big = i % 2 == 1
    ans = adult if ask_big else child
    assert (S - gap) // 2 == child and (S + gap) // 2 == adult and (S - gap) % 2 == 0
    q = "When a %s's %s was born, the %s was %d years old. Now their ages add up to %d years. How old is the %s now?" % (
        small, big, big, gap, S, big if ask_big else small)
    q = "A %s was %d years old when %s %s was born. Now their ages add up to %d years. How old is the %s now?" % (big, gap, pos, small, S, big if ask_big else small)
    expr_t = "(%d + %d) ÷ 2" % (S, gap) if ask_big else "(%d − %d) ÷ 2" % (S, gap)
    at_birth = (str(gap), "%d was the %s's age on the day the %s was born, not now." % (gap, big, small))
    wrong = [
        slip("%d − %d" % (S, gap), "That is two lots of the %s's age: {sum}. Halve it." % small),
        wslip("%d ÷ 2" % S, "Half of %d would make them the same age: {sum}. But the %s is %d years older." % (S, big, gap)) or at_birth,
        slip("(%d − %d) ÷ 2" % (S, gap), "That is the %s's age: {sum}." % small) if ask_big else
        slip("(%d + %d) ÷ 2" % (S, gap), "That is the %s's age: {sum}." % big),
        at_birth,
    ]
    hints = ["On the day the %s was born, how many years older was the %s? That gap never changes." % (small, big),
             "Take the gap away from the sum, then halve.",
             "A similar one: the mother was 25 at the birth and the sum now is 41: (41 − 25) ÷ 2 = 8."]
    steps = ["The %s is always %d years older than the %s." % (big, gap, small),
             "%s: (%d − %d) ÷ 2 = %d." % (small.capitalize(), S, gap, child),
             ("%s: %d + %d = %d." % (big.capitalize(), child, gap, adult)) if ask_big else ("So the %s is %d." % (small, child))]
    beats = [
        beat("The %s was %d when the %s was born. Now their ages add up to %d. How old is the %s?" % (big, gap, small, S, big if ask_big else small),
             W("g1", "%s was %d at the %s's birth" % (big.capitalize(), gap, small), tone="given", label=True),
             W("g2", "Sum now = %d. %s = ?" % (S, big.capitalize() if ask_big else small.capitalize()), tone="given", label=True)),
        beat("On the day the %s was born, the %s was %d. How much older is the %s today?" % (small, big, gap, big),
             ask=choose("%d years" % gap, ["more than %d years" % gap, "fewer than %d years" % gap], "Both have the same birthdays every year, so the gap stays %d years." % gap)),
        beat("So the %s is always %d years older. Cut those %d years off the sum and two equal ages are left." % (big, gap, gap),
             W("s1", "%d − %d = %d" % (S, gap, S - gap))),
        beat("Half of %d is %d. That is the %s's age." % (S - gap, child, small), W("s2", "%d ÷ 2 = %d" % (S - gap, child))),
    ]
    if ask_big:
        beats.append(beat("The %s is %d years older: %d plus %d is %d." % (big, gap, child, gap, adult), W("s3", "%d + %d = %d" % (child, gap, adult))))
    beats += [
        beat("In one line:", W("ans", "%s = %d" % (expr_t, ans), tone="answer"), MARK("ans", str(ans))),
        beat("Check: %d plus %d is %d, and %d minus %d is %d. Both clues fit." % (child, adult, S, adult, child, gap),
             W("c1", "%d + %d = %d" % (child, adult, S)), W("c2", "%d − %d = %d" % (adult, child, gap))),
        beat("The age of a parent when a child is born is the gap between their ages, for ever."),
    ]
    return Q("age-at-birth-gap", level, q, (str(ans), "Yes! %s = %d." % (expr_t, ans)), wrong, hints, steps, beats, board="expr")


PLAN = [
    (a1, ["Easy", "Medium", "Hard", "Medium"]),
    (a2, ["Medium", "Medium", "Hard", "Medium", "Hard"]),
    (a3, ["Hard", "Hard", "Hard"]),
    (a4, ["Medium", "Hard", "Medium", "Hard"]),
    (a5, ["Hard", "Medium", "Hard", "Hard"]),
    (a6, ["Medium", "Hard", "Medium"]),
]
