"""Grade 5 Simple interest: exam-level Hard questions, computed here.

Each type function draws clean numbers, computes the answer exactly, builds the wrong
choices from named slips, re-derives the answer a second way and asserts both agree.
See examlib.py for what is checked after. Modelled on the kinds of question the IPM
Grade 5 paper asks (sum from the amount, time to grow, rate, months, interest per month,
two amounts, two parts, interest as a part of the sum), never on their wording or numbers.
"""
from fractions import Fraction as F
from math import gcd

from examlib import ASK, B, NOTE, MARK, W, item, n, need, person, retry_unless, rs

NODE = "gr5_interest"


def clean(x, places=2):
    return (F(x) * 10 ** places).denominator == 1


def pct(x):
    return "%s%%" % n(x)


def yrs(x):
    return "%s year%s" % (n(x), "" if x == 1 else "s")


def mths(x):
    return "%s month%s" % (n(x), "" if x == 1 else "s")


RATES = [4, 5, 6, 8, 10, 12, 15, 20]


def h_principal(rng, k):
    tpl = "ab"[k % 2]
    r = rng.choice(RATES)
    t = rng.choice([2, 3, 4, 5, 6, 8])
    rt = r * t
    retry_unless(rt <= 80)
    P = rng.choice(range(500, 20001, 100))
    I = F(P) * rt / 100
    retry_unless(I.denominator == 1)
    I = int(I)
    A = P + I
    one = F(A, 100 + rt)
    need(one * 100 == P and F(P) * r * t / 100 == I, "principal two ways")
    if tpl == "a":
        q = "At %d%% per annum simple interest, what sum of money will amount to ₹%d in %d years?" % (r, A, t)
        ans = rs(P)
        wrong = []
        ia = F(A) * rt / 100
        if ia.denominator == 1:
            wrong.append((rs(A - ia), "This takes the interest on ₹%d. The interest is on the sum at the start, which is smaller." % A))
        oneyr = F(A) * 100 / (100 + r)
        if clean(oneyr):
            wrong.append((rs(oneyr), "This counts the interest for one year only. It earns for %d years." % t))
        wrong.append((rs(I), "This is the interest, not the sum put in at the start."))
        wrong.append((rs(A - rt), "This takes away the per cent as if it were rupees."))
        last = "So the sum is ₹%d." % P
    else:
        q = "A sum of money amounts to ₹%d in %d years at %d%% per annum simple interest. How much interest does it earn?" % (A, t, r)
        ans = rs(I)
        wrong = [(rs(P), "This is the sum put in at the start, not the interest.")]
        ia = F(A) * rt / 100
        if ia.denominator == 1:
            wrong.append((rs(ia), "This works the interest out on ₹%d. The interest is on the sum at the start." % A))
        wrong.append((rs(F(I, t)) if clean(F(I, t)) else rs(A - rt), "This is the interest for one year only." if clean(F(I, t)) else "This takes away the per cent as if it were rupees."))
        wrong.append((rs(A - rt), "This takes away the per cent as if it were rupees."))
        last = "So the interest is ₹%d." % I
    hints = [
        "Call the sum at the start 100%%. Each year it earns %d%% of itself." % r,
        "In %d years the interest is %d × %d%% of the sum. The amount ₹%d is the sum and the interest together." % (t, t, r, A),
        "A similar one: at 10% for 3 years the interest is 30%, so the amount is 130% of the sum. If the amount is ₹1300, 1% is ₹10 and the sum is ₹1000.",
    ]
    steps = [
        "Interest in %d years = %d × %d%% = %d%% of the sum, so the amount is 100%% + %d%% = %d%%." % (t, t, r, rt, rt, 100 + rt),
        "1%% of the sum = %d ÷ %d = ₹%s." % (A, 100 + rt, n(one)),
        "Sum = 100 × %s = ₹%d%s." % (n(one), P, "" if tpl == "a" else "; interest = %d − %d = ₹%d" % (A, P, I)),
        last,
    ]
    steps = [s.replace("%%", "%") for s in steps]
    beats = [
        B("Some money earns %d per cent simple interest a year, for %d years. It grows to %d rupees. %s" % (
            r, t, A, "How much was put in at the start?" if tpl == "a" else "How much of that is interest?"),
          W("q", "%d%% per annum for %d years. Amount = ₹%d." % (r, t, A), "given", True),
          W("q2", "Sum at the start = ?" if tpl == "a" else "Interest = ?", label=True)),
        B("Think of the starting sum as 100 per cent. Each year it earns %d per cent of itself." % r,
          W("w", "Starting sum = 100%", label=True)),
        B("It earns %d per cent every year, for %d years. How much interest is that altogether?" % (r, t),
          ask=ASK(["%d%% of the sum" % rt, "%d%% of the sum" % r, "%d%% of the sum" % (r + t)], 0,
                  "Simple interest earns the same each year. %d per cent, %d times over, is %d per cent." % (r, t, rt), rot=k)),
        B("%d times %d is %d. So the interest is %d per cent of the starting sum." % (t, r, rt, rt), W("s1", "%d × %d%% = %d%%" % (t, r, rt))),
        B("Careful now. Is %d the starting sum, the interest, or both together?" % A,
          ask=ASK(["both together", "the starting sum", "the interest"], 0,
                  "Amount means everything at the end: the starting sum and the interest together.", rot=k + 1)),
        B("So %d rupees is 100 per cent plus %d per cent, which is %d per cent of the starting sum." % (A, rt, 100 + rt),
          W("s2", "100%% + %d%% = %d%%" % (rt, 100 + rt))),
    ]
    # Equal pieces when they are few (the bar board draws them): 140% is 7 pieces of 20%.
    g = gcd(100, rt)
    pieces_sum, pieces_amt = 100 // g, (100 + rt) // g
    if tpl == "a" and 2 <= pieces_sum <= 12 and pieces_amt <= 12:
        piece = F(A, pieces_amt)
        need(piece * pieces_sum == P, "principal by pieces")
        beats += [
            B("Cut the starting sum into %d equal pieces of %d per cent each. Then %d per cent is %d of those pieces." % (pieces_sum, g, 100 + rt, pieces_amt),
              W("pc", "100%%: %d pieces of %d%%. %d%%: %d pieces." % (pieces_sum, g, 100 + rt, pieces_amt), label=True)),
            B("%d pieces are %d rupees. One piece is %d divided by %d, which is %s." % (pieces_amt, A, A, pieces_amt, n(piece)),
              W("s3", "%d ÷ %d = %s" % (A, pieces_amt, n(piece))), NOTE("s3", "= %s" % n(piece), "%d%%" % g)),
            B("The starting sum is %d pieces: %d times %s is %d." % (pieces_sum, pieces_sum, n(piece), P),
              W("s4", "%d × %s = %d" % (pieces_sum, n(piece), P))),
        ]
    else:
        beats += [
            B("%d per cent is %d rupees, so 1 per cent is %d divided by %d, which is %s." % (100 + rt, A, A, 100 + rt, n(one)),
              W("s3", "%d ÷ %d = %s" % (A, 100 + rt, n(one))), NOTE("s3", "= %s" % n(one), "1%")),
            B("The starting sum is 100 per cent: 100 times %s is %d." % (n(one), P), W("s4", "100 × %s = %d" % (n(one), P))),
        ]
    if tpl == "a":
        beats += [
            B("So %d rupees was put in at the start." % P, W("ans", "Sum at the start = %s" % ans, "answer", True), MARK("ans", ans)),
            B("Check: %d per cent of %d is %s a year. %d years give %d. And %d plus %d is %d." % (r, P, n(F(P * r, 100)), t, I, P, I, A),
              W("c1", "%d%% of %d = %s" % (r, P, n(F(P * r, 100)))), W("c2", "%d × %s = %d" % (t, n(F(P * r, 100)), I)), W("c3", "%d + %d = %d" % (P, I, A))),
        ]
    else:
        beats += [
            B("The interest is the amount take away the starting sum. %d minus %d is %d." % (A, P, I),
              W("s5", "%d − %d = %d" % (A, P, I)), W("ans", "Interest = %s" % ans, "answer", True), MARK("ans", ans)),
            B("Check: %d per cent of %d is %d times %s, which is %d. It matches." % (rt, P, rt, n(one), I), W("c1", "%d × %s = %d" % (rt, n(one), I))),
        ]
    beats.append(B("So when you are given the amount, remember it is the starting sum and the interest together. Work out what per cent that is, then go back to 100 per cent."))
    note = ("Yes! ₹%d is %d%% of the sum, so 1%% is ₹%s and the sum is ₹%d." % (A, 100 + rt, n(one), P)) if tpl == "a" else \
        ("Yes! The sum is ₹%d, so the interest is ₹%d − ₹%d = ₹%d." % (P, A, P, I))
    return tpl, item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=("prin", P, r, t, tpl))


def h_time(rng, k):
    tpl = "ab"[k % 2]
    if tpl == "a":
        r = rng.choice([5, 8, 10, 12.5, 20, 25])
        r = F(r)
        times = rng.choice([2, 3, 4])
        T = F((times - 1) * 100) / r
        retry_unless(T.denominator == 1 and T <= 25)
        need(F(100) * r * T / 100 == (times - 1) * 100, "time two ways")
        word = {2: "double", 3: "three times", 4: "four times"}[times]
        q = "In how many years will a sum of money become %s itself at %s%% per annum simple interest?" % ("double" if times == 2 else word + " as much as", n(r)) \
            if times == 2 else "In how many years will a sum of money become %s itself at %s%% per annum simple interest?" % (word, n(r))
        ans = yrs(T)
        wrong = []
        if times > 2:
            wrong.append((yrs(F(100) / r), "This is the time for the sum to double. It must grow by %d times itself." % (times - 1)))
        tn = F(times * 100) / r
        if clean(tn, 1):
            wrong.append((yrs(tn), "This counts the whole %d times as interest. The sum itself is already there, so the interest is only %d times the sum." % (times, times - 1)))
        tr = F((times - 1) * 100) / (2 * r)
        if clean(tr, 1) and tr != T:
            wrong.append((yrs(tr), "This counts the interest as if it were double each year."))
        if (times - 1) * r != T:
            wrong.append((yrs((times - 1) * r), "This multiplies by the rate instead of dividing by it."))
        hints = [
            "Becoming %s itself means the interest is %d times the sum, which is %d%% of it." % (word if times > 2 else "double", times - 1, (times - 1) * 100),
            "Each year the interest is %s%% of the sum. How many years make %d%%?" % (n(r), (times - 1) * 100),
            "A similar one: at 10% a year, a sum doubles when the interest is 100%, which takes 100 ÷ 10 = 10 years.",
        ]
        steps = [
            "To become %s itself, the interest must be %d × 100%% = %d%% of the sum." % (word if times > 2 else "double", times - 1, (times - 1) * 100),
            "Each year the interest is %s%% of the sum." % n(r),
            "Years = %d ÷ %s = %s." % ((times - 1) * 100, n(r), n(T)),
            "So it takes %s." % ans,
        ]
        steps = [s.replace("%%", "%") for s in steps]
        beats = [
            B("A sum earns %s per cent simple interest a year. When will it become %s itself?" % (n(r), word if times > 2 else "double"),
              W("q", "%s%% per annum. Becomes %d × the sum." % (n(r), times), "given", True), W("q2", "Time = ? years", label=True)),
            B("Call the sum 100 per cent. To become %d times itself, the amount must be %d per cent." % (times, times * 100),
              W("s1", "%d × 100%% = %d%%" % (times, times * 100))),
            B("How much of that %d per cent is interest?" % (times * 100),
              ask=ASK(["%d%%" % ((times - 1) * 100), "%d%%" % (times * 100), "100%"], 0,
                      "The amount is the sum and the interest together. The sum is 100 per cent, so the interest is the rest.", rot=k)),
            B("%d minus 100 is %d. So the interest must be %d per cent of the sum." % (times * 100, (times - 1) * 100, (times - 1) * 100),
              W("s2", "%d%% − 100%% = %d%%" % (times * 100, (times - 1) * 100))),
            B("Each year the sum earns %s per cent. How many years make %d per cent? %d divided by %s is %s." % (n(r), (times - 1) * 100, (times - 1) * 100, n(r), n(T)),
              W("s3", "%d ÷ %s = %s" % ((times - 1) * 100, n(r), n(T)))),
            B("So it takes %s years." % n(T), W("ans", "Time = %s" % ans, "answer", True), MARK("ans", ans)),
            B("Check: %s years at %s per cent a year is %s times %s, which is %d per cent." % (n(T), n(r), n(T), n(r), (times - 1) * 100),
              W("c1", "%s × %s = %d" % (n(T), n(r), (times - 1) * 100))),
            B("So to grow to a number of times the sum, find the interest as a per cent of the sum, then share it over the rate."),
        ]
        note = "Yes! The interest must be %d%% of the sum, and at %s%% a year that takes %s years." % ((times - 1) * 100, n(r), n(T))
        key = ("timeA", r, times)
    else:
        r = rng.choice(RATES)
        P = rng.choice(range(500, 20001, 100))
        T = rng.choice([2, 3, 4, 5, 6, 8, 10])
        I = F(P) * r * T / 100
        retry_unless(I.denominator == 1 and r * T <= 80)
        I = int(I)
        A = P + I
        per_year = F(P * r, 100)
        retry_unless(per_year.denominator == 1)
        per_year = int(per_year)
        need(F(I, per_year) == T and F((A - P) * 100, P * r) == T, "years two ways")
        q = "In how many years will ₹%d amount to ₹%d at %d%% per annum simple interest?" % (P, A, r)
        ans = yrs(T)
        wrong = []
        ta = F(A * 100, P * r)
        if clean(ta, 1):
            wrong.append((yrs(ta), "This uses the whole amount as the interest. Take away the sum put in first."))
        ti = F(I, r)
        if clean(ti, 1) and ti != T and ti <= 3 * T:
            wrong.append((yrs(ti), "This divides the interest by the rate. Divide it by one year's interest in rupees."))
        if T + 1 != 0:
            tp = F(I * 100, A * r)
            if clean(tp, 1) and tp != T:
                wrong.append((yrs(tp), "This works out a year's interest on the amount. The interest is on the sum put in."))
        wrong.append((yrs(2 * T), "This takes only half of one year's interest, so the years come out double."))
        hints = [
            "First find the interest: the amount take away the sum put in.",
            "One year's interest is %d%% of ₹%d. How many of those make the whole interest?" % (r, P),
            "A similar one: ₹1000 at 10% earns ₹100 a year. If it amounts to ₹1400, the interest is ₹400, which takes 4 years.",
        ]
        steps = [
            "Interest = %d − %d = ₹%d." % (A, P, I),
            "One year's interest = %d%% of %d = ₹%d." % (r, P, per_year),
            "Years = %d ÷ %d = %d." % (I, per_year, T),
            "So it takes %s." % ans,
        ]
        beats = [
            B("%d rupees grows to %d rupees at %d per cent simple interest. How many years does that take?" % (P, A, r),
              W("q", "₹%d amounts to ₹%d at %d%% per annum" % (P, A, r), "given", True), W("q2", "Time = ? years", label=True)),
            B("How do we find the interest?",
              ask=ASK(["%d − %d" % (A, P), "%d + %d" % (A, P), "₹%d is the interest" % A], 0,
                      "The amount is the sum put in and the interest together. Take the sum away and the interest is left.", rot=k)),
            B("%d minus %d is %d. That is the interest for all the years." % (A, P, I), W("s1", "%d − %d = %d" % (A, P, I)), NOTE("s1", "= %d" % I, "interest")),
            B("Now one year's interest. %d per cent of %d: %d is %d hundreds, and each hundred earns %d. %d times %d is %d." % (r, P, P, P // 100, r, P // 100, r, per_year),
              W("s2", "%d ÷ 100 = %d" % (P, P // 100)), W("s3", "%d × %d = %d" % (P // 100, r, per_year)), NOTE("s3", "= %d" % per_year, "1 year")),
            B("Each year adds %d. How many years make %d? %d divided by %d is %d." % (per_year, I, I, per_year, T),
              W("s4", "%d ÷ %d = %d" % (I, per_year, T))),
            B("So it takes %d years." % T, W("ans", "Time = %s" % ans, "answer", True), MARK("ans", ans)),
            B("Check with the formula: principal, times rate, times time, divided by 100. %d times %d times %d, divided by 100, is %d." % (P, r, T, I),
              W("f", "Simple interest = Principal × Rate × Time ÷ 100", label=True), W("c1", "%d × %d × %d ÷ 100 = %d" % (P, r, T, I))),
            B("So for the time: find the whole interest, find one year's interest, and see how many years fit."),
        ]
        note = "Yes! The interest is ₹%d and one year's interest is ₹%d, so it takes %d years." % (I, per_year, T)
        key = ("timeB", P, r, T)
    return tpl, item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=key)


def h_rate(rng, k):
    tpl = "ab"[k % 2]
    if tpl == "a":
        r = rng.choice(RATES + [3, 7, 9, 11])
        P = rng.choice(range(1000, 30001, 100))
        t = rng.choice([2, 3, 4, 5, 6])
        I = F(P) * r * t / 100
        retry_unless(I.denominator == 1 and (I / t).denominator == 1)
        I = int(I)
        A = P + I
        y = I // t
        need(F(y * 100, P) == r and F(I * 100, P * t) == r, "rate two ways")
        name, he, his, him = person(rng)
        q = "%s borrowed ₹%d at simple interest. After %d years %s cleared the loan by paying ₹%d. What was the rate of interest per annum?" % (name, P, t, he, A)
        ans = pct(r)
        wrong = []
        allyrs = F(I * 100, P)
        if clean(allyrs):
            wrong.append((pct(allyrs), "This is the interest for all the years together. The rate is for one year."))
        ra = F(A * 100, P * t)
        if clean(ra):
            wrong.append((pct(ra), "This uses the whole amount paid as the interest. Take away the money borrowed first."))
        wrong.append((pct(r * 2), "This shares the interest over half the years."))
        wrong.append((pct(F(r, 2)), "This shares the interest over twice as many years."))
        hints = [
            "First find the interest: the money paid back take away the money borrowed.",
            "Share the interest over the %d years to get one year's interest, then see what each ₹100 earns." % t,
            "A similar one: ₹2000 becomes ₹2600 in 3 years. The interest is ₹600, so ₹200 a year, which is ₹10 on each ₹100: 10%.",
        ]
        steps = [
            "Interest = %d − %d = ₹%d." % (A, P, I),
            "One year's interest = %d ÷ %d = ₹%d." % (I, t, y),
            "Rate = %d ÷ %d = %d (the sum has %d hundreds)." % (y, P // 100, r, P // 100),
            "So the rate is %s per annum." % ans,
        ]
        beats = [
            B("%s borrows %d rupees and after %d years pays back %d rupees. We want the rate of interest." % (name, P, t, A),
              W("q", "₹%d borrowed, ₹%d paid back after %d years" % (P, A, t), "given", True), W("q2", "Rate of interest = ? % per annum", label=True)),
            B("So how do we find the interest?",
              ask=ASK(["%d − %d" % (A, P), "%d + %d" % (A, P), "₹%d is the interest" % A], 0,
                      "The money paid back is the loan and the interest together. Take the loan away and the interest is left.", rot=k)),
            B("%d minus %d is %d. So the interest is %d rupees, for all %d years." % (A, P, I, I, t), W("s1", "%d − %d = %d" % (A, P, I)), NOTE("s1", "= %d" % I, "interest")),
            B("Careful: the rate is for one year, not for all %d. Simple interest is the same every year, so one year's interest is %d divided by %d, which is %d." % (t, I, t, y),
              W("s2", "%d ÷ %d = %d" % (I, t, y)), NOTE("s2", "= %d" % y, "1 year")),
            B("The rate tells us what every 100 rupees earns in one year. %d divided by 100 is %d, so the money is %d hundreds." % (P, P // 100, P // 100),
              W("m", "Rate = interest on each ₹100 in 1 year", label=True), W("s3", "%d ÷ 100 = %d" % (P, P // 100))),
            B("%d hundreds earn %d rupees a year. %d divided by %d is %d, so each hundred earns %d rupees." % (P // 100, y, y, P // 100, r, r),
              W("s4", "%d ÷ %d = %d" % (y, P // 100, r))),
            B("Each 100 rupees earns %d rupees a year. That is a rate of %d per cent per annum." % (r, r),
              W("ans", "Rate = %s per annum" % ans, "answer", True), MARK("ans", ans)),
            B("Check with the formula: %d times %d times %d, divided by 100, is %d. That is our interest." % (P, r, t, I),
              W("f", "Simple interest = Principal × Rate × Time ÷ 100", label=True), W("c", "%d × %d × %d ÷ 100 = %d" % (P, r, t, I))),
            B("So for the rate: amount minus principal gives the interest. Share it over the years, and then over the hundreds."),
        ]
        note = "Yes! The interest is ₹%d, which is ₹%d a year, and that is %d on each hundred." % (I, y, r)
        key = ("rateA", P, r, t)
    else:
        times = rng.choice([2, 3])
        t = rng.choice([4, 5, 8, 10, 12, 16, 20, 25])
        r = F((times - 1) * 100, t)
        retry_unless(clean(r, 1) and r <= 25)
        need(r * t == (times - 1) * 100, "rate two ways")
        word = "double" if times == 2 else "become three times as much as"
        q = "A sum of money put at simple interest %s itself in %d years. What is the rate of interest per annum?" % ("doubles" if times == 2 else "becomes three times", t)
        ans = pct(r)
        wrong = []
        r2 = F(times * 100, t)
        if clean(r2, 1):
            wrong.append((pct(r2), "This counts the whole amount as interest. The sum itself is already there."))
        if times == 3:
            wrong.append((pct(F(100, t)), "This is the rate for the sum to double. Here the interest is twice the sum."))
        wrong.append((pct((times - 1) * 100), "This is the interest for all %d years. The rate is for one year." % t))
        rr = F(t, times - 1)
        if clean(rr, 1) and rr != r:
            wrong.append((pct(rr), "This divides the other way round: the years by the interest."))
        hints = [
            "Call the sum 100%%. To become %s itself, the interest must be %d%% of the sum." % ("double" if times == 2 else "three times", (times - 1) * 100),
            "That interest is earned over %d years. Share it equally over the years." % t,
            "A similar one: a sum doubles in 10 years when the interest is 100% in 10 years, which is 10% a year.",
        ]
        hints = [h.replace("%%", "%") for h in hints]
        steps = [
            ("Interest = %d × 100%% − 100%% = %d%% of the sum." % (times, (times - 1) * 100)).replace("%%", "%"),
            "It is earned over %d years, so each year = %d ÷ %d = %s%%." % (t, (times - 1) * 100, t, n(r)),
            "So the rate is %s per annum." % ans,
        ]
        beats = [
            B("A sum %s in %d years at simple interest. We want the rate." % ("doubles" if times == 2 else "becomes three times itself", t),
              W("q", "Becomes %d × the sum in %d years" % (times, t), "given", True), W("q2", "Rate = ? % per annum", label=True)),
            B("Call the sum 100 per cent. Then the amount is %d per cent." % (times * 100), W("s1", "%d × 100%% = %d%%" % (times, times * 100))),
            B("How much of the %d per cent is interest?" % (times * 100),
              ask=ASK(["%d%%" % ((times - 1) * 100), "%d%%" % (times * 100), "100%"], 0,
                      "The amount is the sum and the interest together. The sum is 100 per cent, so the interest is the rest.", rot=k)),
            B("%d minus 100 is %d. So %d per cent is earned in %d years." % (times * 100, (times - 1) * 100, (times - 1) * 100, t),
              W("s2", "%d%% − 100%% = %d%%" % (times * 100, (times - 1) * 100))),
            B("Simple interest is the same every year. %d divided by %d is %s." % ((times - 1) * 100, t, n(r)),
              W("s3", "%d ÷ %d = %s" % ((times - 1) * 100, t, n(r)))),
            B("So the rate is %s per cent per annum." % n(r), W("ans", "Rate = %s per annum" % ans, "answer", True), MARK("ans", ans)),
            B("Check: %s per cent a year for %d years is %s times %d, which is %d per cent." % (n(r), t, n(r), t, (times - 1) * 100),
              W("c1", "%s × %d = %d" % (n(r), t, (times - 1) * 100))),
            B("So write the growth as a per cent of the sum, take away the sum itself, then share over the years."),
        ]
        note = "Yes! The interest is %d%% of the sum in %d years, which is %s%% a year." % ((times - 1) * 100, t, n(r))
        key = ("rateB", times, t)
    return tpl, item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=key)


def h_months(rng, k):
    tpl = "ab"[k % 2]
    r = rng.choice([6, 8, 9, 10, 12, 15, 18, 24])
    m = rng.choice([3, 4, 6, 8, 9, 10, 15, 18, 20])
    P = rng.choice(range(1000, 50001, 100))
    I = F(P) * r * m / 1200
    retry_unless(I.denominator == 1 and m != 12)
    I = int(I)
    yr = F(P * r, 100)
    retry_unless(yr.denominator == 1 and (yr / 12 * m) == I)
    retry_unless(clean(yr / 12) and clean(yr / r))
    need(F(P) * r * F(m, 12) / 100 == I, "months two ways")
    if tpl == "a":
        q = "Find the simple interest on ₹%d for %d months at %d%% per annum." % (P, m, r)
        ans = rs(I)
        wrong = [(rs(F(P * r * m, 100)), "This uses the months as if they were years. %d months is only part of a year." % m if m < 12 else "This uses the months as if they were years."),
                 (rs(yr), "This is the interest for one whole year."),
                 (rs(P + I), "This is the amount: the sum and the interest together. The question asks for the interest only.")]
        last = "So the interest is ₹%d." % I
    else:
        q = "What sum of money will earn a simple interest of ₹%d in %d months at %d%% per annum?" % (I, m, r)
        ans = rs(P)
        wrong = []
        mp = F(I * 100, r * m)
        if clean(mp):
            wrong.append((rs(mp), "This uses the months as if they were years."))
        op = F(I * 100, r)
        if clean(op):
            wrong.append((rs(op), "This treats ₹%d as a whole year's interest. It is for %d months only." % (I, m)))
        wrong.append((rs(int(yr)), "This is one year's interest, not the sum put in."))
        wrong.append((rs(P + I), "This adds the interest on. The question asks for the sum put in."))
        last = "So the sum is ₹%d." % P
    hints = [
        "The rate is per annum, for 12 months. Work out the interest for a year, then for the months.",
        ("One year's interest is %d%% of ₹%d. %d months is %d out of 12 months." % (r, P, m, m)) if tpl == "a" else
        ("₹%d is for %d months. Find one month's interest, then a whole year's." % (I, m)),
        "A similar one: ₹1200 at 10% earns ₹120 in a year, which is ₹10 a month, so in 3 months it earns ₹30.",
    ]
    mo = F(int(yr), 12)
    if tpl == "a":
        steps = [
            "One year's interest = %d%% of %d = ₹%d." % (r, P, int(yr)),
            "One month's interest = %d ÷ 12 = ₹%s." % (int(yr), n(mo)),
            "%d months' interest = %d × %s = ₹%d." % (m, m, n(mo), I),
            last,
        ]
    else:
        steps = [
            "One month's interest = %d ÷ %d = ₹%s." % (I, m, n(mo)),
            "One year's interest = 12 × %s = ₹%d." % (n(mo), int(yr)),
            "%d%% of the sum is %d, so 1%% is %d ÷ %d = %s and the sum is 100 × %s = ₹%d." % (r, int(yr), int(yr), r, n(F(int(yr), r)), n(F(int(yr), r)), P),
            last,
        ]
        steps = [s.replace("%%", "%") for s in steps]
    retry_unless(clean(mo) and clean(F(int(yr), r)))
    if tpl == "a":
        beats = [
            B("%d rupees at %d per cent per annum, for %d months. We want the simple interest." % (P, r, m),
              W("q", "₹%d at %d%% per annum for %d months" % (P, r, m), "given", True), W("q2", "Interest = ?", label=True)),
            B("Per annum means per year. How many months is that?",
              ask=ASK(["12 months", "%d months" % m, "100 months"], 0, "Per annum means for one year, and a year has 12 months.", rot=k)),
            B("So first the interest for a whole year. %d is %d hundreds, and each hundred earns %d. %d times %d is %d." % (P, P // 100, r, P // 100, r, int(yr)),
              W("l0", "1 year = 12 months", label=True), W("s1", "%d ÷ 100 = %d" % (P, P // 100)), W("s2", "%d × %d = %d" % (P // 100, r, int(yr))),
              NOTE("s2", "= %d" % int(yr), "1 year")),
            B("One month is a twelfth of that: %d divided by 12 is %s." % (int(yr), n(mo)), W("s3", "%d ÷ 12 = %s" % (int(yr), n(mo))), NOTE("s3", "= %s" % n(mo), "1 month")),
            B("%d months give %d times %s, which is %d." % (m, m, n(mo), I), W("s4", "%d × %s = %d" % (m, n(mo), I))),
            B("So the interest is %d rupees." % I, W("ans", "Interest = %s" % ans, "answer", True), MARK("ans", ans)),
            B("Check with the formula, writing the time as %d twelfths of a year: %d times %d times %d, divided by 1200, is %d." % (m, P, r, m, I),
              W("c1", "%d × %d × %d ÷ 1200 = %d" % (P, r, m, I))),
            B("So when the time is in months, remember the rate is for 12 months. Find a month's interest, then scale up."),
        ]
        note = "Yes! A year's interest is ₹%d, a month's is ₹%s, and %d months give ₹%d." % (int(yr), n(mo), m, I)
    else:
        one = F(int(yr), r)
        beats = [
            B("Some money earns %d rupees of interest in %d months, at %d per cent per annum. How much money is it?" % (I, m, r),
              W("q", "Interest ₹%d in %d months at %d%% per annum" % (I, m, r), "given", True), W("q2", "Sum = ?", label=True)),
            B("The rate is per annum, for a whole year. So first turn %d rupees into one year's interest. What do we find first?" % I,
              ask=ASK(["one month's interest", "%d%% of %d" % (r, I), "%d × 100" % I], 0,
                      "%d rupees was earned in %d months. One month's share is %d divided by %d." % (I, m, I, m), rot=k)),
            B("%d divided by %d is %s for one month." % (I, m, n(mo)), W("s1", "%d ÷ %d = %s" % (I, m, n(mo))), NOTE("s1", "= %s" % n(mo), "1 month")),
            B("A year is 12 months. 12 times %s is %d for one year." % (n(mo), int(yr)),
              W("l0", "1 year = 12 months", label=True), W("s2", "12 × %s = %d" % (n(mo), int(yr))), NOTE("s2", "= %d" % int(yr), "1 year")),
            B("%d per cent of the sum is %d rupees. So 1 per cent is %d divided by %d, which is %s." % (r, int(yr), int(yr), r, n(one)),
              W("s3", "%d ÷ %d = %s" % (int(yr), r, n(one)))),
            B("The sum is 100 per cent: 100 times %s is %d." % (n(one), P),
              W("s4", "100 × %s = %d" % (n(one), P)), W("ans", "Sum = %s" % ans, "answer", True), MARK("ans", ans)),
            B("Check: %d times %d times %d, divided by 1200, is %d, the interest given." % (P, r, m, I), W("c1", "%d × %d × %d ÷ 1200 = %d" % (P, r, m, I))),
            B("So turn the months into a year's interest first, then go from the rate back to 100 per cent."),
        ]
        note = "Yes! ₹%d in %d months is ₹%d a year, and that is %d%% of ₹%d." % (I, m, int(yr), r, P)
    return tpl, item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=("mon", P, r, m, tpl))


def h_monthly(rng, k):
    tpl = "ab"[k % 2]
    r = rng.choice([6, 8, 9, 10, 12, 15, 18, 20, 24])
    if tpl == "a":
        x = rng.choice(range(50, 1001, 10))
        yr = 12 * x
        P = F(yr * 100, r)
        retry_unless(P.denominator == 1 and P <= 60000)
        P = int(P)
        need(F(P) * r / 1200 == x, "monthly two ways")
        q = "How much money must be invested at %d%% per annum simple interest to earn ₹%d of interest every month?" % (r, x)
        ans = rs(P)
        wrong = []
        mp = F(x * 100, r)
        if clean(mp):
            wrong.append((rs(mp), "This treats ₹%d as a whole year's interest. It is earned every month." % x))
        wrong.append((rs(yr), "This is one year's interest, not the money invested."))
        wrong.append((rs(yr * r), "This multiplies by the rate instead of dividing by it."))
        wrong.append((rs(P + yr), "This adds a year's interest on to the money invested."))
        hints = [
            "The rate is per annum. First find the interest for a whole year.",
            "A year's interest is 12 × ₹%d. That is %d%% of the money invested." % (x, r),
            "A similar one: ₹50 a month is ₹600 a year. At 10% a year, ₹600 is 10% of the sum, so 1% is ₹60 and the sum is ₹6000.",
        ]
        steps = [
            "One year's interest = 12 × %d = ₹%d." % (x, yr),
            "%d%% of the sum = %d, so 1%% = %d ÷ %d = ₹%s." % (r, yr, yr, r, n(F(yr, r))),
            "Sum = 100 × %s = ₹%d." % (n(F(yr, r)), P),
            "So ₹%d must be invested." % P,
        ]
        steps = [s.replace("%%", "%") for s in steps]
        retry_unless(clean(F(yr, r)))
        beats = [
            B("We want %d rupees of interest every month, at %d per cent per annum. How much must be invested?" % (x, r),
              W("q", "₹%d interest each month at %d%% per annum" % (x, r), "given", True), W("q2", "Sum invested = ?", label=True)),
            B("The rate is for a whole year. So what is the interest for one year?",
              ask=ASK(["12 × %d" % x, "%d" % x, "%d × %d" % (x, r)], 0, "Per annum means a year, and a year has 12 months, each earning %d rupees." % x, rot=k)),
            B("12 times %d is %d rupees a year." % (x, yr), W("l0", "1 year = 12 months", label=True), W("s1", "12 × %d = %d" % (x, yr)), NOTE("s1", "= %d" % yr, "1 year")),
            B("That %d is %d per cent of the money invested. So 1 per cent is %d divided by %d, which is %s." % (yr, r, yr, r, n(F(yr, r))),
              W("s2", "%d ÷ %d = %s" % (yr, r, n(F(yr, r))))),
            B("The money invested is 100 per cent: 100 times %s is %d." % (n(F(yr, r)), P),
              W("s3", "100 × %s = %d" % (n(F(yr, r)), P)), W("ans", "Sum invested = %s" % ans, "answer", True), MARK("ans", ans)),
            B("Check: %d per cent of %d is %d a year, and %d shared over 12 months is %d a month." % (r, P, yr, yr, x),
              W("c1", "%d%% of %d = %d" % (r, P, yr)), W("c2", "%d ÷ 12 = %d" % (yr, x))),
            B("So when interest is given per month, make it a year's interest first, then go from the rate back to 100 per cent."),
        ]
        note = "Yes! ₹%d a month is ₹%d a year, which is %d%% of ₹%d." % (x, yr, r, P)
        key = ("mA", x, r)
    else:
        P = rng.choice(range(1200, 60001, 600))
        yr = F(P * r, 100)
        mo = yr / 12
        retry_unless(yr.denominator == 1 and mo.denominator == 1)
        yr, mo = int(yr), int(mo)
        need(F(P) * r * F(1, 12) / 100 == mo, "per month two ways")
        name, he, his, him = person(rng)
        q = "%s deposits ₹%d in a bank at %d%% per annum simple interest. How much interest does the money earn each month?" % (name, P, r)
        ans = rs(mo)
        wrong = [(rs(yr), "This is the interest for a whole year. A month is one twelfth of a year.")]
        m10 = F(yr, 10)
        if clean(m10):
            wrong.append((rs(m10), "This shares a year's interest over ten months, but a year has twelve."))
        wrong.append((rs(P * r // 12) if (P * r) % 12 == 0 else rs(yr * 12), "This forgets that a per cent is a part out of a hundred." if (P * r) % 12 == 0 else "This multiplies by 12 instead of dividing."))
        wrong.append((rs(yr * 12), "This multiplies by 12 instead of dividing."))
        hints = [
            "Find the interest for a whole year first, then share it over the months.",
            "One year's interest is %d%% of ₹%d. A year has 12 months." % (r, P),
            "A similar one: ₹3000 at 8% earns ₹240 a year, which is ₹240 ÷ 12 = ₹20 a month.",
        ]
        steps = [
            "One year's interest = %d%% of %d = ₹%d." % (r, P, yr),
            "One month's interest = %d ÷ 12 = ₹%d." % (yr, mo),
            "So it earns ₹%d each month." % mo,
        ]
        beats = [
            B("%d rupees earns %d per cent per annum. How much interest is that each month?" % (P, r),
              W("q", "₹%d at %d%% per annum" % (P, r), "given", True), W("q2", "Interest each month = ?", label=True)),
            B("First a whole year. %d is %d hundreds, and each hundred earns %d a year. %d times %d is %d." % (P, P // 100, r, P // 100, r, yr),
              W("s1", "%d ÷ 100 = %d" % (P, P // 100)), W("s2", "%d × %d = %d" % (P // 100, r, yr)), NOTE("s2", "= %d" % yr, "1 year")),
            B("A year's interest is %d. How do we find one month's?" % yr,
              ask=ASK(["%d ÷ 12" % yr, "%d ÷ 10" % yr, "%d × 12" % yr], 0, "A year has 12 months, each earning the same. So share %d equally over 12." % yr, rot=k)),
            B("%d divided by 12 is %d." % (yr, mo), W("l0", "1 year = 12 months", label=True), W("s3", "%d ÷ 12 = %d" % (yr, mo))),
            B("So the money earns %d rupees every month." % mo, W("ans", "Interest each month = %s" % ans, "answer", True), MARK("ans", ans)),
            B("Check: 12 months of %d is %d, a year's interest." % (mo, yr), W("c1", "12 × %d = %d" % (mo, yr))),
            B("So for interest each month: find the year's interest, then divide by 12."),
        ]
        note = "Yes! A year's interest is ₹%d, and ₹%d ÷ 12 is ₹%d." % (yr, yr, mo)
        key = ("mB", P, r)
    return tpl, item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=key)


def h_two_amounts(rng, k):
    tpl = "ab"[k % 2]
    r = rng.choice(RATES)
    P = rng.choice(range(1000, 20001, 100))
    y = F(P * r, 100)
    retry_unless(y.denominator == 1)
    y = int(y)
    t1 = rng.choice([2, 3, 4, 5])
    t2 = t1 + rng.choice([2, 3, 4])
    A1, A2 = P + y * t1, P + y * t2
    need(F(A2 - A1, t2 - t1) == y and A1 - t1 * F(A2 - A1, t2 - t1) == P, "two amounts two ways")
    q_story = "A sum of money at simple interest amounts to ₹%d in %d years and to ₹%d in %d years." % (A1, t1, A2, t2)
    if tpl == "a":
        q = q_story + " What is the sum?"
        ans = rs(P)
        wrong = [(rs(A1 - (A2 - A1)), "This takes the extra money for %s as the interest for %d years. Find one year's interest first." % (yrs(t2 - t1), t1)) if t2 - t1 != t1 else
                 (rs(A1 - y), "This takes away only one year's interest."),
                 (rs(A2 - A1), "This is the interest for the extra %s, not the sum." % yrs(t2 - t1)),
                 (rs(A1 - y), "This takes away only one year's interest."),
                 (rs(A2 - y * t1), "This starts from the later amount but takes away the interest for the earlier time.")]
        last = "So the sum is ₹%d." % P
    else:
        q = q_story + " What is the rate of interest per annum?"
        ans = pct(r)
        wrong = []
        ra = F((A2 - A1) * 100, P)
        if clean(ra) and ra != r:
            wrong.append((pct(ra), "This is the interest for all the extra years together, not for one year."))
        r1 = F(y * 100, A1)
        if clean(r1):
            wrong.append((pct(r1), "This compares a year's interest with the amount. The rate is on the sum put in."))
        if y != r and y <= 60:
            wrong.append((pct(y), "This is one year's interest in rupees, not the rate."))
        rr = F((A2 - A1) * 100, A1)
        if clean(rr) and rr != r:
            wrong.append((pct(rr), "This compares the extra money with the first amount. Find the sum first."))
        wrong.append((pct(2 * r), "This shares the interest over half the years."))
        last = "So the rate is %s per annum." % ans
    hints = [
        "The amounts differ only by the interest for the extra years. That gives one year's interest.",
        "From %d years to %d years is %s, and the amount grows by ₹%d − ₹%d." % (t1, t2, yrs(t2 - t1), A2, A1),
        "A similar one: ₹1200 after 2 years and ₹1300 after 3 years means ₹100 a year, so the sum is ₹1200 − 2 × ₹100 = ₹1000.",
    ]
    steps = [
        "Interest for %s = %d − %d = ₹%d, so one year's interest = %d ÷ %d = ₹%d." % (yrs(t2 - t1), A2, A1, A2 - A1, A2 - A1, t2 - t1, y),
        "Sum = %d − %d × %d = %d − %d = ₹%d." % (A1, t1, y, A1, t1 * y, P),
    ]
    if tpl == "b":
        steps.append("Rate = %d ÷ %d = %d (the sum has %d hundreds)." % (y, P // 100, r, P // 100))
    steps.append(last)
    beats = [
        B("The money grows to %d rupees after %d years, and to %d rupees after %d years. %s" % (A1, t1, A2, t2, "We want the sum put in." if tpl == "a" else "We want the rate."),
          W("q", "After %d years: ₹%d. After %d years: ₹%d." % (t1, A1, t2, A2), "given", True), W("q2", "Sum = ?" if tpl == "a" else "Rate = ? % per annum", label=True)),
        B("The sum stays the same. So what makes the second amount bigger?",
          ask=ASK(["the interest for the extra years", "a bigger sum", "a higher rate"], 0,
                  "Simple interest adds the same amount every year. The later amount has only had more years of interest.", rot=k)),
        B("From %d years to %d years is %d minus %d, which is %d years. The amount grew by %d minus %d, which is %d." % (t1, t2, t2, t1, t2 - t1, A2, A1, A2 - A1),
          W("s1", "%d − %d = %d" % (t2, t1, t2 - t1)), W("s2", "%d − %d = %d" % (A2, A1, A2 - A1))),
        B("So one year's interest is %d divided by %d, which is %d." % (A2 - A1, t2 - t1, y), W("s3", "%d ÷ %d = %d" % (A2 - A1, t2 - t1, y)), NOTE("s3", "= %d" % y, "1 year")),
        B("After %d years the amount was %d. That is the sum plus %d years of interest: %d times %d is %d." % (t1, A1, t1, t1, y, t1 * y),
          W("s4", "%d × %d = %d" % (t1, y, t1 * y))),
        B("Take it away: %d minus %d is %d. That is the sum." % (A1, t1 * y, P), W("s5", "%d − %d = %d" % (A1, t1 * y, P)), NOTE("s5", "= %d" % P, "sum")),
    ]
    if tpl == "a":
        beats += [
            B("So the sum is %d rupees." % P, W("ans", "Sum = %s" % ans, "answer", True), MARK("ans", ans)),
            B("Check: %d plus %d times %d is %d plus %d, which is %d." % (P, t2, y, P, t2 * y, A2), W("c1", "%d × %d = %d" % (t2, y, t2 * y)), W("c2", "%d + %d = %d" % (P, t2 * y, A2))),
        ]
    else:
        beats += [
            B("Now the rate: what each 100 rupees earns in a year. %d is %d hundreds, and they earn %d a year. %d divided by %d is %d." % (P, P // 100, y, y, P // 100, r),
              W("s6", "%d ÷ 100 = %d" % (P, P // 100)), W("s7", "%d ÷ %d = %d" % (y, P // 100, r))),
            B("So the rate is %d per cent per annum." % r, W("ans", "Rate = %s per annum" % ans, "answer", True), MARK("ans", ans)),
        ]
    beats.append(B("So with two amounts, the difference gives the interest for the extra years. From that, one year's interest, then the sum."))
    note = ("Yes! One year's interest is ₹%d, so the sum is ₹%d − %d × ₹%d = ₹%d." % (y, A1, t1, y, P)) if tpl == "a" else \
        ("Yes! The sum is ₹%d and it earns ₹%d a year, which is %s." % (P, y, ans))
    return tpl, item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=("two", P, r, t1, t2, tpl))


def h_two_parts(rng, k):
    tpl = "ab"[k % 2]
    name, he, his, him = person(rng)
    if tpl == "a":
        r1, r2 = rng.sample([4, 5, 6, 8, 10, 12, 15], 2)
        P = rng.choice(range(2000, 30001, 500))
        x = rng.choice(range(500, P, 500))
        I = F(x * r1 + (P - x) * r2, 100)
        retry_unless(I.denominator == 1 and x != P - x)
        I = int(I)
        need(F(100 * I - P * r2, r1 - r2) == x, "two parts two ways")
        q = "%s lends ₹%d in two parts, one at %d%% and the other at %d%% per annum simple interest. The total interest in one year is ₹%d. How much is lent at %d%%?" % (
            name, P, r1, r2, I, r1)
        ans = rs(x)
        allr2 = F(P * r2, 100)
        wrong = [(rs(P - x), "This is the part lent at %d%%. The question asks for the part at %d%%." % (r2, r1)),
                 (rs(F(P, 2)) if F(P, 2) != x else rs(P - x), "This splits the money in half. The interest tells us the split is not equal."),
                 (rs(F(I * 100, r1)) if clean(F(I * 100, r1)) and F(I * 100, r1) < P else rs(abs(I - int(allr2)) if allr2.denominator == 1 else P - x),
                  "This treats the whole interest as coming from the %d%% part." % r1 if clean(F(I * 100, r1)) and F(I * 100, r1) < P else "This is the extra interest, not the money that earns it.")]
        base = F(P * r2, 100)
        retry_unless(base.denominator == 1)
        base = int(base)
        extra = I - base
        step_r = r1 - r2
        retry_unless(extra != 0 and (F(extra * 100, step_r)).denominator == 1)
        hints = [
            "Suppose all of it were lent at %d%%. Compare that interest with the real interest." % r2,
            "At %d%% the whole ₹%d would earn %d%% of ₹%d. The difference comes from the part at %d%%, which earns %d%% %s on each ₹100." % (
                r2, P, r2, P, r1, abs(step_r), "more" if step_r > 0 else "less"),
            "A similar one: ₹1000 split between 5% and 10% earns ₹80. All at 5% would earn ₹50; the extra ₹30 comes from 5% more on the 10% part, so that part is ₹600.",
        ]
        steps = [
            "If all were at %d%%: %d%% of %d = ₹%d." % (r2, r2, P, base),
            "Difference = %d − %d = ₹%d%s." % (max(I, base), min(I, base), abs(extra), ""),
            "Each ₹100 at %d%% earns %d %s than at %d%%, so the part at %d%% = %d ÷ %d × 100 = ₹%d." % (r1, abs(step_r), "more" if step_r > 0 else "less", r2, r1, abs(extra), abs(step_r), x),
            "So ₹%d is lent at %d%%." % (x, r1),
        ]
        sign_word = "more" if step_r > 0 else "less"
        beats = [
            B("%s lends %d rupees, part at %d per cent and the rest at %d per cent. In a year the interest is %d rupees. How much is at %d per cent?" % (name, P, r1, r2, I, r1),
              W("q", "₹%d: part at %d%%, rest at %d%%" % (P, r1, r2), "given", True), W("q1", "Interest in 1 year = ₹%d" % I, "given", True),
              W("q2", "Part at %d%% = ?" % r1, label=True)),
            B("A neat trick: pretend all of it is lent at %d per cent. %d is %d hundreds, each earning %d. %d times %d is %d." % (r2, P, P // 100, r2, P // 100, r2, base),
              W("s1", "%d ÷ 100 = %d" % (P, P // 100)), W("s2", "%d × %d = %d" % (P // 100, r2, base))),
            B("The real interest is %d, not %d. Why is it different?" % (I, base),
              ask=ASK(["part earns %d%%, not %d%%" % (r1, r2), "the years are different", "the total is different"], 0,
                      "The only change from our pretend is the part lent at %d per cent. Each hundred of it earns a different amount." % r1, rot=k)),
            B("The difference is %d minus %d, which is %d." % (max(I, base), min(I, base), abs(extra)), W("s3", "%d − %d = %d" % (max(I, base), min(I, base), abs(extra)))),
            B("Each hundred at %d per cent earns %d %s than at %d per cent. So %d divided by %d is the number of hundreds." % (r1, abs(step_r), sign_word, r2, abs(extra), abs(step_r)),
              W("s4", "%d − %d = %d" % (max(r1, r2), min(r1, r2), abs(step_r))), W("s5", "%d ÷ %d = %d" % (abs(extra), abs(step_r), x // 100))),
            B("%d hundreds is %d rupees. So %d rupees is lent at %d per cent." % (x // 100, x, x, r1),
              W("s6", "%d × 100 = %d" % (x // 100, x)), W("ans", "Part at %d%% = %s" % (r1, ans), "answer", True), MARK("ans", ans)),
            B("Check: the rest is %d minus %d, which is %d. %d per cent of %d is %s, and %d per cent of %d is %s. Together %d." % (
                P, x, P - x, r1, x, n(F(x * r1, 100)), r2, P - x, n(F((P - x) * r2, 100)), I),
              W("c0", "%d − %d = %d" % (P, x, P - x)),
              W("c1", "%s + %s = %d" % (n(F(x * r1, 100)), n(F((P - x) * r2, 100)), I))),
            B("So to split money between two rates, pretend it is all at one rate, and let the difference tell you the other part."),
        ]
        note = "Yes! ₹%d at %d%% earns ₹%s and ₹%d at %d%% earns ₹%s, which is ₹%d." % (x, r1, n(F(x * r1, 100)), P - x, r2, n(F((P - x) * r2, 100)), I)
        retry_unless(clean(F(x * r1, 100)) and clean(F((P - x) * r2, 100)))
        key = ("split", P, r1, r2, x)
    else:
        r1 = rng.choice([4, 5, 6, 8, 10, 12])
        t1 = rng.choice([2, 3, 4, 5, 6])
        r2 = rng.choice([4, 5, 6, 8, 10, 12, 15])
        t2 = rng.choice([2, 3, 4, 5, 6, 8])
        retry_unless(r1 * t1 != r2 * t2)
        X = rng.choice(range(1000, 20001, 100))
        I = F(X * r1 * t1, 100)
        Y = F(X * r1 * t1, r2 * t2)
        retry_unless(I.denominator == 1 and Y.denominator == 1 and Y % 10 == 0 and X <= 3 * Y and Y <= 3 * X)
        I, Y = int(I), int(Y)
        need(F(Y * r2 * t2, 100) == I, "equal interest two ways")
        q = "What sum of money lent at %d%% per annum for %d years will earn the same simple interest as ₹%d lent at %d%% per annum for %d years?" % (r2, t2, X, r1, t1)
        ans = rs(Y)
        wrong = [(rs(X), "This keeps the same sum. A different rate and time need a different sum."),
                 (rs(I), "This is the interest, not the sum that earns it.")]
        up = F(X * r2 * t2, r1 * t1)
        if clean(up):
            wrong.append((rs(up), "This turns the fraction upside down. A higher rate or longer time needs a smaller sum."))
        wrong.append((rs(F(X * r1, r2)) if clean(F(X * r1, r2)) and F(X * r1, r2) != Y else rs(X + I), "This matches the rates but forgets the years." if clean(F(X * r1, r2)) and F(X * r1, r2) != Y else "This adds the interest on to the sum."))
        hints = [
            "First find the interest ₹%d earns at %d%% for %d years." % (X, r1, t1),
            "Then find the sum that earns that interest at %d%% for %d years: %d years at %d%% is %d%% of the sum." % (r2, t2, t2, r2, r2 * t2),
            "A similar one: ₹1000 at 10% for 2 years earns ₹200. At 5% for 4 years a sum earns 20% of itself, so the sum is ₹1000 again.",
        ]
        steps = [
            "Interest = %d × %d × %d ÷ 100 = ₹%d." % (X, r1, t1, I),
            "At %d%% for %d years the interest is %d × %d = %d%% of the sum." % (r2, t2, t2, r2, r2 * t2),
            "Sum = %d ÷ %d × 100 = ₹%d." % (I, r2 * t2, Y),
            "So the sum is ₹%d." % Y,
        ]
        one = F(I, r2 * t2)
        retry_unless(clean(one))
        # One year of the matching interest, then the hundreds that earn it (the bar board's deposit shape).
        per_year = F(I, t2)
        hundreds = per_year / r2
        by_year = per_year.denominator == 1 and hundreds.denominator == 1 and hundreds * 100 == Y
        beats = [
            B("%d rupees at %d per cent for %d years earns some interest. What sum earns the same at %d per cent for %d years?" % (X, r1, t1, r2, t2),
              W("q", "₹%d at %d%% for %d years" % (X, r1, t1), "given", True), W("q1", "Same interest at %d%% for %d years" % (r2, t2), "given", True),
              W("q2", "Sum = ?", label=True)),
            B("First the interest we must match. Principal times rate times time, divided by 100.",
              W("f", "Simple interest = Principal × Rate × Time ÷ 100", label=True), W("s1", "%d × %d × %d ÷ 100 = %d" % (X, r1, t1, I)), NOTE("s1", "= %d" % I, "interest")),
            B("The new sum must earn %d rupees in %d years. Simple interest is the same every year. What is one year's share?" % (I, t2),
              ask=ASK(["%d ÷ %d" % (I, t2), "%d × %d" % (I, t2), "%d − %d" % (I, t2)], 0,
                      "The same amount comes every year, so share %d equally over the %d years." % (I, t2), rot=k)),
            B("%d divided by %d is %s rupees a year." % (I, t2, n(per_year)),
              W("s2", "%d ÷ %d = %s" % (I, t2, n(per_year))), NOTE("s2", "= %s" % n(per_year), "1 year")),
            B("At %d per cent, each 100 rupees earns %d rupees a year. So %s divided by %d is the number of hundreds: %s." % (r2, r2, n(per_year), r2, n(hundreds)),
              W("s3", "%s ÷ %d = %s" % (n(per_year), r2, n(hundreds)))),
            B("%s hundreds is %d rupees." % (n(hundreds), Y), W("s4", "%s × 100 = %d" % (n(hundreds), Y)), W("ans", "Sum = %s" % ans, "answer", True), MARK("ans", ans)),
            B("Check: %d times %d times %d, divided by 100, is %d, the same interest." % (Y, r2, t2, I), W("c1", "%d × %d × %d ÷ 100 = %d" % (Y, r2, t2, I))),
            B("So to match an interest, work it out first, then find one year's share and the hundreds that earn it at the new rate."),
        ] if by_year else [
            B("%d rupees at %d per cent for %d years earns some interest. What sum earns the same at %d per cent for %d years?" % (X, r1, t1, r2, t2),
              W("q", "₹%d at %d%% for %d years" % (X, r1, t1), "given", True), W("q1", "Same interest at %d%% for %d years" % (r2, t2), "given", True),
              W("q2", "Sum = ?", label=True)),
            B("First the interest we must match. Principal times rate times time, divided by 100.",
              W("f", "Simple interest = Principal × Rate × Time ÷ 100", label=True), W("s1", "%d × %d × %d ÷ 100 = %d" % (X, r1, t1, I)), NOTE("s1", "= %d" % I, "interest")),
            B("Now the new sum. At %d per cent for %d years, what per cent of itself does it earn?" % (r2, t2),
              ask=ASK(["%d%%" % (r2 * t2), "%d%%" % r2, "%d%%" % (r2 + t2)], 0,
                      "Simple interest earns the same each year: %d per cent, %d times over." % (r2, t2), rot=k)),
            B("%d times %d is %d per cent." % (t2, r2, r2 * t2), W("s2", "%d × %d%% = %d%%" % (t2, r2, r2 * t2))),
            B("So %d per cent of the new sum is %d rupees. 1 per cent is %d divided by %d, which is %s." % (r2 * t2, I, I, r2 * t2, n(one)),
              W("s3", "%d ÷ %d = %s" % (I, r2 * t2, n(one)))),
            B("The sum is 100 per cent: 100 times %s is %d." % (n(one), Y), W("s4", "100 × %s = %d" % (n(one), Y)), W("ans", "Sum = %s" % ans, "answer", True), MARK("ans", ans)),
            B("Check: %d times %d times %d, divided by 100, is %d, the same interest." % (Y, r2, t2, I), W("c1", "%d × %d × %d ÷ 100 = %d" % (Y, r2, t2, I))),
            B("So to match an interest, work it out first, then see what sum earns it at the new rate and time."),
        ]
        note = "Yes! Both earn ₹%d: ₹%d is %d%% of ₹%d." % (I, I, r2 * t2, Y)
        key = ("same", X, r1, t1, r2, t2)
    return tpl, item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=key)


FRACTIONS = [(1, 2), (1, 4), (3, 4), (2, 5), (3, 5), (1, 5), (3, 10), (1, 10), (9, 20), (3, 8), (7, 10), (4, 5)]


def h_fraction(rng, k):
    tpl = "ab"[k % 2]
    a, b = rng.choice(FRACTIONS)
    frac_pct = F(a * 100, b)
    if tpl == "a":
        t = rng.choice([2, 3, 4, 5, 6, 8, 10])
        r = frac_pct / t
        retry_unless(clean(r, 1) and r >= 2)
        need(r * t == F(a, b) * 100, "rate from fraction two ways")
        q = "The simple interest on a sum of money for %d years is %d/%d of the sum. What is the rate of interest per annum?" % (t, a, b)
        ans = pct(r)
        wrong = [(pct(frac_pct), "This is the interest for all the years together. The rate is for one year.")]
        if a * t != r:
            wrong.append((pct(F(a * 100, b * t) * 2), "This shares the interest over half the years.") if F(a * 100, b * t) * 2 != frac_pct else (pct(a * t), "This multiplies the top of the fraction by the years."))
        rr = F(100 * t * a, b) / 100
        inv = F(b * 100, a * t)
        if clean(inv, 1) and inv != r and inv <= 4 * r:
            wrong.append((pct(inv), "This turns the fraction upside down."))
        r_more = frac_pct / (t + 1)
        if clean(r_more, 1):
            wrong.append((pct(r_more), "This shares the interest over one year too many."))
        if t > 2 and clean(frac_pct / (t - 1), 1):
            wrong.append((pct(frac_pct / (t - 1)), "This shares the interest over one year too few."))
        hints = [
            "Write %d/%d of the sum as a per cent of the sum." % (a, b),
            "That per cent is earned over %d years. Share it equally over the years." % t,
            "A similar one: interest of 1/2 of the sum in 5 years is 50% in 5 years, which is 10% a year.",
        ]
        steps = [
            "%d/%d of the sum = %d/%d × 100%% = %s%% of the sum." % (a, b, a, b, n(frac_pct)),
            "Over %d years: %s ÷ %d = %s%% each year." % (t, n(frac_pct), t, n(r)),
            "So the rate is %s per annum." % ans,
        ]
        steps = [s.replace("%%", "%") for s in steps]
        beats = [
            B("In %d years the interest is %d out of %d parts of the sum. We want the rate per year." % (t, a, b),
              W("q", "Interest in %d years = %d/%d of the sum" % (t, a, b), "given", True), W("q2", "Rate = ? % per annum", label=True)),
            B("Rates are per cents, so write %d over %d as a per cent. Make the bottom 100." % (a, b),
              W("s1", "%d/%d = %s/100" % (a, b, n(frac_pct))) if frac_pct.denominator == 1 else W("s1", "%d/%d × 100 = %s" % (a, b, n(frac_pct)))),
            B("So the interest is %s per cent of the sum. Is that for one year?" % n(frac_pct),
              ask=ASK(["no: for all %d years" % t, "yes: it is the rate", "no: for half a year"], 0,
                      "The question says the interest for %d years. Simple interest is shared equally over the years." % t, rot=k)),
            B("Share it over the %d years: %s divided by %d is %s." % (t, n(frac_pct), t, n(r)), W("s2", "%s ÷ %d = %s" % (n(frac_pct), t, n(r)))),
            B("So the rate is %s per cent per annum." % n(r), W("ans", "Rate = %s per annum" % ans, "answer", True), MARK("ans", ans)),
            B("Check: %s per cent for %d years is %s per cent, which is %d over %d of the sum." % (n(r), t, n(frac_pct), a, b),
              W("c1", "%s × %d = %s" % (n(r), t, n(frac_pct)))),
            B("So turn a fraction of the sum into a per cent first, then share it over the years."),
        ]
        note = "Yes! %d/%d of the sum is %s%%, and over %d years that is %s%% a year." % (a, b, n(frac_pct), t, n(r))
        key = ("fracA", a, b, t)
    else:
        r = F(rng.choice([4, 5, 6, 8, 10, 12, 15, 20, 25]))
        T = frac_pct / r
        retry_unless(clean(T, 1) and T >= 1 and T.denominator in (1, 2))
        need(T * r == F(a, b) * 100, "time from fraction two ways")
        q = "At %s%% per annum simple interest, in how many years will the interest on a sum of money be %d/%d of the sum?" % (n(r), a, b)
        ans = yrs(T)
        wrong = []
        inv = F(b * 100, a) / r
        if clean(inv, 1) and inv != T and inv <= 4 * T:
            wrong.append((yrs(inv), "This turns the fraction upside down."))
        t_amt = F(a * 100, (b - a)) / r
        if clean(t_amt, 1) and t_amt != T:
            wrong.append((yrs(t_amt), "This compares the interest with the rest of the parts, not with the whole sum."))
        tw = F(100, r)
        if tw != T and clean(tw, 1):
            wrong.append((yrs(tw), "This is the time for the interest to equal the whole sum."))
        if frac_pct * r / 100 != T and clean(frac_pct * r / 100, 1) and frac_pct * r / 100 > 0:
            wrong.append((yrs(frac_pct * r / 100), "This multiplies by the rate instead of dividing by it."))
        wrong.append((yrs(T / 2), "This counts the rate twice for each year."))
        hints = [
            "Write %d/%d of the sum as a per cent of the sum." % (a, b),
            "Each year the interest is %s%% of the sum. How many years make that per cent?" % n(r),
            "A similar one: 1/2 of the sum is 50%, and at 10% a year that takes 5 years.",
        ]
        steps = [
            "%d/%d of the sum = %s%% of the sum." % (a, b, n(frac_pct)),
            "Each year adds %s%%, so years = %s ÷ %s = %s." % (n(r), n(frac_pct), n(r), n(T)),
            "So it takes %s." % ans,
        ]
        beats = [
            B("The rate is %s per cent a year. When will the interest be %d out of %d parts of the sum?" % (n(r), a, b),
              W("q", "%s%% per annum. Interest = %d/%d of the sum" % (n(r), a, b), "given", True), W("q2", "Time = ? years", label=True)),
            B("Write %d over %d as a per cent of the sum. Make the bottom 100." % (a, b),
              W("s1", "%d/%d = %s/100" % (a, b, n(frac_pct))) if frac_pct.denominator == 1 else W("s1", "%d/%d × 100 = %s" % (a, b, n(frac_pct)))),
            B("So the interest must reach %s per cent of the sum. Each year adds %s per cent. What do we work out?" % (n(frac_pct), n(r)),
              ask=ASK(["%s ÷ %s" % (n(frac_pct), n(r)), "%s × %s" % (n(frac_pct), n(r)), "%s − %s" % (n(frac_pct), n(r))], 0,
                      "Each year adds the same %s per cent. Count how many lots of %s fit into %s." % (n(r), n(r), n(frac_pct)), rot=k)),
            B("%s divided by %s is %s." % (n(frac_pct), n(r), n(T)), W("s2", "%s ÷ %s = %s" % (n(frac_pct), n(r), n(T)))),
            B("So it takes %s years." % n(T), W("ans", "Time = %s" % ans, "answer", True), MARK("ans", ans)),
            B("Check: %s per cent a year for %s years is %s per cent." % (n(r), n(T), n(frac_pct)), W("c1", "%s × %s = %s" % (n(r), n(T), n(frac_pct)))),
            B("So turn the fraction into a per cent of the sum, then see how many years of the rate make it."),
        ]
        note = "Yes! %d/%d of the sum is %s%%, and at %s%% a year that takes %s years." % (a, b, n(frac_pct), n(r), n(T))
        key = ("fracB", a, b, r)
    return tpl, item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=key)


# (type id, difficulty, how many, function)
TYPES = [
    ("sum-from-amount", "Hard", 3, h_principal),
    ("time-to-grow", "Hard", 3, h_time),
    ("rate-of-interest", "Hard", 3, h_rate),
    ("time-in-months", "Hard", 3, h_months),
    ("interest-each-month", "Hard", 3, h_monthly),
    ("two-amounts", "Hard", 3, h_two_amounts),
    ("two-parts-or-equal-interest", "Hard", 3, h_two_parts),
    ("interest-as-part-of-sum", "Hard", 4, h_fraction),
]
