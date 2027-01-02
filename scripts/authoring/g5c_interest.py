"""Grade 5 Simple interest: exam-level Medium questions (round two, G5C), computed here.

Round one (g5_exam_interest.py) wrote only Hard questions. These are the Medium ones the
paper asks most: interest or amount from principal, rate and time (years or months), and the
reverse questions (rate, time, principal) with clean numbers, in Indian contexts.

Each type function draws clean numbers, computes the answer exactly, builds each wrong
choice as a slip (text, note, calc): `calc` is the slip's arithmetic with the question's
numbers, and the build recomputes it from the string (examlib.strict_problems). The answer is
re-derived a second way and asserted. The lessons follow the bar board's interest shape
(one hundred earns R a year, P ÷ 100 hundreds, then years), as round one's served lessons do.
"""
from fractions import Fraction as F

from examlib import ASK, B, MARK, NOTE, W, cap, item, n, need, person, retry_unless

NODE = "gr5_interest"

BANKS = ["a bank", "a post office savings scheme", "a cooperative bank", "a small savings scheme"]


def rs(x):
    return "₹%d" % x


# ── 1. The amount after T years ──────────────────────────────────────────────

def m_amount(rng, k):
    tpl = "ab"[k % 2]
    P = rng.choice(range(8, 61)) * 100
    R = rng.choice([4, 5, 6, 8, 9, 10, 12, 15])
    T = rng.choice([2, 3, 4, 5, 6])
    hundreds = P // 100
    year = hundreds * R
    I = year * T
    A = P + I
    need(I * 100 == P * R * T and A == P * (100 + R * T) // 100, "amount two ways")
    name, he, his, him = person(rng)
    where = rng.choice(BANKS)
    if tpl == "a":
        q = "%s puts %s in %s at %d%% per annum simple interest. How much will %s get back after %d years?" % (name, rs(P), where, R, he, T)
    else:
        q = "%s borrows %s from %s at %d%% per annum simple interest. What amount must %s repay after %d years?" % (name, rs(P), where, R, he, T)
    ans = rs(A)
    wrong = [
        (rs(I), "This is only the interest. The amount is the principal and the interest together.", "%d × %d × %d ÷ 100" % (P, R, T)),
        (rs(P + year), "This adds only one year's interest. The money earns interest for %d years." % T, "%d + %d × %d ÷ 100" % (P, P, R)),
        (rs(P + hundreds * (R + T)), "This adds the rate and the years. One hundred earns %d a year for %d years: multiply them." % (R, T),
         "%d + %d × (%d + %d)" % (P, hundreds, R, T)),
        (rs(P - I), "This takes the interest away. Interest is added to the principal.", "%d − %d × %d × %d ÷ 100" % (P, P, R, T)),
    ]
    retry_unless(P - I > 0)
    hints = [
        "The amount is the principal plus the interest for all %d years." % T,
        "Every ₹100 earns ₹%d in a year. How many hundreds are in %s?" % (R, rs(P)),
        "A similar one: ₹500 at 4% for 3 years. 5 hundreds earn 5 × 4 = ₹20 a year, so ₹60 in 3 years, and the amount is ₹560.",
    ]
    steps = [
        "Hundreds in the principal: %d ÷ 100 = %d." % (P, hundreds),
        "Interest for one year = %d × %d = ₹%d." % (hundreds, R, year),
        "Interest for %d years = %d × %d = ₹%d." % (T, year, T, I),
        "Amount = %d + %d = ₹%d." % (P, I, A),
    ]
    beats = [
        B("%s has %d rupees at %d per cent simple interest for %d years. We want the amount at the end." % (name, P, R, T),
          W("q", "%s at %d%% per annum for %d years" % (rs(P), R, T), "given", True),
          W("q2", "Amount = ?", label=True)),
        B("%d per cent means every 100 rupees earns %d rupees in one year." % (R, R),
          W("l1", "Every ₹100 earns ₹%d in 1 year" % R, label=True)),
        B("How many hundreds are in %d? %d divided by 100 is %d." % (P, P, hundreds), W("s1", "%d ÷ 100 = %d" % (P, hundreds))),
        B("Each hundred earns %d a year. Which sum gives one year's interest?" % R,
          ask=ASK(["%d × %d" % (hundreds, R), "%d + %d" % (hundreds, R), "%d × %d" % (P, R)], 0,
                  "Each of the %d hundreds earns %d rupees, so multiply." % (hundreds, R), rot=k)),
        B("%d times %d is %d rupees a year." % (hundreds, R, year), W("s2", "%d × %d = %d" % (hundreds, R, year)), NOTE("s2", "= %d" % year, "one year")),
        B("Simple interest is the same every year, so %d years earn %d times %d, which is %d." % (T, T, year, I),
          W("s3", "%d × %d = %d" % (year, T, I))),
        B("The amount is the principal and the interest together: %d plus %d is %d." % (P, I, A),
          W("s4", "%d + %d = %d" % (P, I, A)), W("ans", "Amount = %s" % ans, "answer", True), MARK("ans", ans)),
        B("Check with the formula: %d times %d times %d, divided by 100, is %d. It matches." % (P, R, T, I),
          W("c0", "Simple interest = Principal × Rate × Time ÷ 100", label=True), W("c1", "%d × %d × %d ÷ 100 = %d" % (P, R, T, I))),
        B("So the amount is %d rupees: remember to add the interest to the money put in." % A),
    ]
    note = "Yes! The interest is %d × %d × %d ÷ 100 = ₹%d, and %d + %d = ₹%d." % (P, R, T, I, P, I, A)
    return tpl, item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=("amt", P, R, T))


def whole(x):
    return F(x).denominator == 1


def formula_beat(P, R, T, I, say_tail="It matches."):
    return B("Check with the formula: %d times %d times %d, divided by 100, is %d. %s" % (P, R, T, I, say_tail),
             W("c0", "Interest = P × R × T ÷ 100", label=True), W("c1", "%d × %d × %d ÷ 100 = %d" % (P, R, T, I)))


# ── 2. Interest for whole years ──────────────────────────────────────────────

def m_interest(rng, k):
    tpl = "ab"[k % 2]
    P = rng.choice(range(12, 91)) * 100
    R = rng.choice([3, 4, 5, 6, 7, 8, 9, 11, 12])
    T = rng.choice([2, 3, 4, 5, 7])
    h = P // 100
    year = h * R
    I = year * T
    need(I * 100 == P * R * T, "interest two ways")
    name, he, his, him = person(rng)
    if tpl == "a":
        q = "%s deposits %s in %s that pays %d%% per annum simple interest. How much interest will %s earn in %d years?" % (name, rs(P), rng.choice(BANKS), R, he, T)
    else:
        q = "A shopkeeper borrows %s for %d years at %d%% per annum simple interest. How much interest must he pay?" % (rs(P), T, R)
    ans = rs(I)
    wrong = [
        (rs(P + I), "This is the amount: it adds the principal back in. The question asks only for the interest.", "%d + %d × %d × %d ÷ 100" % (P, P, R, T)),
        (rs(year), "This is the interest for one year only. It is earned every year for %d years." % T, "%d × %d ÷ 100" % (P, R)),
        (rs(h * (R + T)), "This adds the rate and the years. Each hundred earns %d a year, for %d years: multiply." % (R, T), "%d × (%d + %d)" % (h, R, T)),
    ]
    hints = [
        "Simple interest is the same every year. Find one year's interest first.",
        "Every ₹100 earns ₹%d in a year. %s is %d hundreds." % (R, rs(P), h),
        "A similar one: ₹600 at 5% for 3 years. 6 hundreds earn 6 × 5 = ₹30 a year, so ₹90 in 3 years.",
    ]
    steps = [
        "Hundreds in the principal: %d ÷ 100 = %d." % (P, h),
        "Interest for one year = %d × %d = ₹%d." % (h, R, year),
        "Interest for %d years = %d × %d = ₹%d." % (T, year, T, I),
        "So the interest is %s." % ans,
    ]
    beats = [
        B("%d rupees at %d per cent simple interest for %d years. How much interest is that?" % (P, R, T),
          W("q", "P = %s, R = %d%% a year, T = %d years" % (rs(P), R, T), "given", True), W("q2", "Interest = ?", label=True)),
        B("%d per cent means every 100 rupees earns %d rupees in a year. How many hundreds are in %d?" % (R, R, P),
          ask=ASK(["%d ÷ 100" % P, "%d × 100" % P, "%d ÷ %d" % (P, R)], 0, "Count the hundreds: share %d into hundreds." % P, rot=k)),
        B("%d divided by 100 is %d hundreds." % (P, h), W("s1", "%d ÷ 100 = %d" % (P, h))),
        B("Each hundred earns %d, so one year gives %d times %d, which is %d rupees." % (R, h, R, year),
          W("s2", "%d × %d = %d" % (h, R, year)), NOTE("s2", "= %d" % year, "one year")),
        B("The same %d comes every year. For %d years: %d times %d is %d." % (year, T, year, T, I),
          W("s3", "%d × %d = %d" % (year, T, I), "answer")),
        formula_beat(P, R, T, I),
        B("So the interest is %d rupees: one year's interest, times the years." % I),
    ]
    note = "Yes! One year gives %d × %d = ₹%d, and %d years give ₹%d." % (h, R, year, T, I)
    return tpl, item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=("int", P, R, T))


# ── 3. Interest for some months ──────────────────────────────────────────────

def m_months(rng, k):
    tpl = "ab"[k % 2]
    P = rng.choice(range(20, 121)) * 100
    R = rng.choice([4, 5, 6, 8, 9, 10, 12, 15])
    M = rng.choice([3, 4, 6, 8, 9, 18])
    h = P // 100
    year = h * R
    retry_unless(year % 12 == 0)
    month = year // 12
    I = month * M
    need(I * 1200 == P * R * M, "months interest two ways")
    name, he, his, him = person(rng)
    if tpl == "a":
        q = "%s keeps %s in %s at %d%% per annum simple interest for %d months. How much interest does %s earn?" % (name, rs(P), rng.choice(BANKS), R, M, he)
    else:
        q = "What is the simple interest on %s for %d months at %d%% per annum?" % (rs(P), M, R)
    ans = rs(I)
    wrong = [
        (rs(year * M), "This takes %d months as %d years. The rate is for a whole year of 12 months." % (M, M), "%d × %d × %d ÷ 100" % (P, R, M)),
        (rs(year), "This is the interest for a whole year. The money stays only %d months." % M, "%d × %d ÷ 100" % (P, R)),
        (rs(P + I), "This is the amount, principal and interest together. The question asks for the interest.", "%d + %d × %d" % (P, month, M)),
    ]
    retry_unless(I != year)
    hints = [
        "The rate is per annum, which means for one year. Find one year's interest, then one month's.",
        "One year is 12 months, so one month's interest is a twelfth of one year's interest.",
        "A similar one: ₹1200 at 10% for 3 months. One year gives ₹120, one month ₹10, so 3 months give ₹30.",
    ]
    steps = [
        "Interest for one year = %d × %d ÷ 100 = ₹%d." % (P, R, year),
        "Interest for one month = %d ÷ 12 = ₹%d." % (year, month),
        "Interest for %d months = %d × %d = ₹%d." % (M, month, M, I),
        "So the interest is %s." % ans,
    ]
    beats = [
        B("%d rupees at %d per cent a year, but only for %d months. How much interest?" % (P, R, M),
          W("q", "%s at %d%% per annum for %d months" % (rs(P), R, M), "given", True), W("q2", "Interest = ?", label=True)),
        B("First one whole year. %d divided by 100 is %d hundreds." % (P, h), W("s1", "%d ÷ 100 = %d" % (P, h))),
        B("Each hundred earns %d a year: %d times %d is %d rupees for one year." % (R, h, R, year),
          W("s2", "%d × %d = %d" % (h, R, year)), NOTE("s2", "= %d" % year, "one year")),
        B("The money stays %d months, not a year. How do we get one month's interest?" % M,
          W("l1", "1 year = 12 months", label=True),
          ask=ASK(["%d ÷ 12" % year, "%d × 12" % year, "%d ÷ %d" % (year, M)], 0, "A year has 12 months, so share the year's interest into 12.", rot=k)),
        B("%d divided by 12 is %d rupees a month." % (year, month), W("s3", "%d ÷ 12 = %d" % (year, month))),
        B("%d months: %d times %d is %d rupees." % (M, month, M, I), W("s4", "%d × %d = %d" % (month, M, I), "answer")),
        B("Check: %d times %d times %d, divided by 1200, is also %d." % (P, R, M, I), W("c1", "%d × %d × %d ÷ 1200 = %d" % (P, R, M, I))),
        B("So the interest for %d months is %d rupees. For months, the rate is still for a whole year." % (M, I)),
    ]
    note = "Yes! One year gives ₹%d, one month ₹%d, and %d months ₹%d." % (year, month, M, I)
    return tpl, item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=("mon", P, R, M))


# ── 4. Find the rate ─────────────────────────────────────────────────────────

def m_rate(rng, k):
    tpl = "ab"[k % 2]
    P = rng.choice(range(10, 81)) * 100
    R = rng.choice([3, 4, 5, 6, 7, 8, 9, 10, 12])
    T = rng.choice([2, 3, 4, 5, 6])
    h = P // 100
    year = h * R
    I = year * T
    A = P + I
    need(F(I, T) / h == R and F((A - P) * 100, P * T) == R, "rate two ways")
    slip_total = F(A - P, h)          # forgot to share over the years: R × T
    slip_amount = F(A, T) / h         # used the amount as the interest
    retry_unless(whole(slip_amount) or (slip_amount * 10).denominator == 1)
    name, he, his, him = person(rng)
    if tpl == "a":
        q = "%s deposits %s in a bank. After %d years %s gets back %s. What is the rate of simple interest per annum?" % (name, rs(P), T, he, rs(A))
    else:
        q = "%s borrows %s and clears the loan after %d years by paying %s. What rate of simple interest per annum was charged?" % (name, rs(P), T, rs(A))
    ans = "%d%%" % R
    wrong = [
        ("%s%%" % n(slip_total), "This is the interest on each ₹100 for all %d years. The rate is for one year: share it by %d." % (T, T),
         "(%d − %d) ÷ (%d ÷ 100)" % (A, P, P)),
        ("%s%%" % n(slip_amount), "This uses %s, the whole amount paid back, as the interest. Take away the %s first." % (rs(A), rs(P)),
         "%d ÷ %d ÷ (%d ÷ 100)" % (A, T, P)),
        ("%s%%" % n(F(year)), "This is one year's interest in rupees. The rate is what each ₹100 earns in a year.", "(%d − %d) ÷ %d" % (A, P, T)),
    ]
    retry_unless(year < 1000)
    hints = [
        "First find the interest: the money at the end take away the money at the start.",
        "Share the interest over the %d years, then share one year's interest over the hundreds in %s." % (T, rs(P)),
        "A similar one: ₹2000 becomes ₹2600 in 5 years. Interest ₹600, so ₹120 a year. 20 hundreds earn ₹120, so each earns ₹6: the rate is 6%.",
    ]
    steps = [
        "Interest = %d − %d = ₹%d." % (A, P, I),
        "Interest for one year = %d ÷ %d = ₹%d." % (I, T, year),
        "Hundreds in %s: %d ÷ 100 = %d, and %d ÷ %d = %d." % (rs(P), P, h, year, h, R),
        "So the rate is %s per annum." % ans,
    ]
    beats = [
        B("%d rupees becomes %d rupees after %d years. We want the rate of interest." % (P, A, T),
          W("q", "P = %s, T = %d years, Amount = %s, R = ?" % (rs(P), T, rs(A)), "given", True)),
        B("First the interest. What sum gives it?",
          ask=ASK(["%d − %d" % (A, P), "%d + %d" % (A, P), "%d ÷ %d" % (A, T)], 0, "The interest is the extra: the amount take away the principal.", rot=k)),
        B("%d minus %d is %d. That is the interest for all %d years." % (A, P, I, T), W("s1", "%d − %d = %d" % (A, P, I))),
        B("The rate is for one year, so share it over %d years: %d divided by %d is %d." % (T, I, T, year), W("s2", "%d ÷ %d = %d" % (I, T, year))),
        B("The principal is %d hundreds: %d divided by 100 is %d." % (h, P, h), W("s3", "%d ÷ 100 = %d" % (P, h))),
        B("%d hundreds earn %d a year, so each hundred earns %d divided by %d, which is %d." % (h, year, year, h, R),
          W("s4", "%d ÷ %d = %d" % (year, h, R))),
        B("Each 100 rupees earns %d rupees a year. That is a rate of %d per cent." % (R, R),
          W("ans", "R = %d%% a year" % R, "answer", True), MARK("ans", "%d%%" % R)),
        formula_beat(P, R, T, I),
        B("So for the rate: find the interest, share it over the years, then over the hundreds."),
    ]
    note = "Yes! The interest is ₹%d, so ₹%d a year, and %d ÷ %d = %d on each ₹100." % (I, year, year, h, R)
    return tpl, item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=("rate", P, R, T))


# ── 5. Find the time ─────────────────────────────────────────────────────────

def m_time(rng, k):
    tpl = "ab"[k % 2]
    P = rng.choice(range(10, 81)) * 100
    R = rng.choice([4, 5, 6, 8, 10, 12, 15])
    T = rng.choice([2, 3, 4, 5, 6, 8])
    h = P // 100
    year = h * R
    I = year * T
    A = P + I
    need(F(A - P, year) == T and F(I * 100, P * R) == T, "time two ways")
    slip_amount = F(A, year)
    retry_unless(whole(slip_amount))
    slip_rate = F(I, R)
    retry_unless(whole(slip_rate))
    name, he, his, him = person(rng)
    if tpl == "a":
        q = "In how many years will %s amount to %s at %d%% per annum simple interest?" % (rs(P), rs(A), R)
    else:
        q = "%s puts %s in a savings scheme that pays %d%% per annum simple interest. After how many years will it grow to %s?" % (name, rs(P), R, rs(A))
    ans = "%d years" % T
    wrong = [
        ("%d years" % int(slip_amount), "This shares the whole amount, %s, by one year's interest. Only the extra, the interest, grows year by year." % rs(A),
         "%d ÷ (%d × %d ÷ 100)" % (A, P, R)),
        ("%d years" % int(slip_rate), "This divides the interest by the rate. Divide it by one year's interest in rupees instead.", "(%d − %d) ÷ %d" % (A, P, R)),
        ("%d years" % (T + 1), "This counts one year too many. That many years of %s each would make more than the interest of %s." % (rs(year), rs(I)), "(%d − %d) ÷ (%d × %d ÷ 100) + 1" % (A, P, P, R)),
    ]
    hints = [
        "Find the interest first, then how much interest comes in one year.",
        "One year's interest is %d%% of %s. How many of those make the whole interest?" % (R, rs(P)),
        "A similar one: ₹1000 grows to ₹1300 at 6%. Interest ₹300, one year ₹60, so 300 ÷ 60 = 5 years.",
    ]
    steps = [
        "Interest = %d − %d = ₹%d." % (A, P, I),
        "Interest for one year = %d ÷ 100 × %d = ₹%d." % (P, R, year),
        "Years = %d ÷ %d = %d." % (I, year, T),
        "So it takes %s." % ans,
    ]
    beats = [
        B("%d rupees grows to %d rupees at %d per cent simple interest. How many years does that take?" % (P, A, R),
          W("q", "P = %s, R = %d%% a year, Amount = %s, T = ?" % (rs(P), R, rs(A)), "given", True)),
        B("First the interest: %d minus %d is %d." % (A, P, I), W("s1", "%d − %d = %d" % (A, P, I))),
        B("Now one year's interest. %d divided by 100 is %d hundreds." % (P, h), W("s2", "%d ÷ 100 = %d" % (P, h))),
        B("Each hundred earns %d a year. Which sum gives one year's interest?" % R,
          ask=ASK(["%d × %d" % (h, R), "%d + %d" % (h, R), "%d × %d" % (I, R)], 0, "%d hundreds, each earning %d: multiply." % (h, R), rot=k)),
        B("%d times %d is %d rupees a year." % (h, R, year), W("s3", "%d × %d = %d" % (h, R, year))),
        B("How many years of %d make %d? %d divided by %d is %d." % (year, I, I, year, T),
          W("s4", "%d ÷ %d = %d" % (I, year, T)), W("ans", "T = %d years" % T, "answer", True), MARK("ans", "%d years" % T)),
        formula_beat(P, R, T, I),
        B("So for the time: find the interest, then see how many years of interest fit into it."),
    ]
    note = "Yes! The interest is ₹%d and one year gives ₹%d, so %d ÷ %d = %d years." % (I, year, I, year, T)
    return tpl, item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=("time", P, R, T))


# ── 6. Find the principal ────────────────────────────────────────────────────

def m_principal(rng, k):
    tpl = "ab"[k % 2]
    P = rng.choice(range(10, 91)) * 100
    R = rng.choice([4, 5, 6, 8, 10, 12, 15])
    T = rng.choice([2, 3, 4, 5, 6])
    h = P // 100
    year = h * R
    I = year * T
    need(F(I, T) / R * 100 == P and F(I * 100, R * T) == P, "principal two ways")
    name, he, his, him = person(rng)
    if tpl == "a":
        q = "%s deposited some money in a bank at %d%% per annum simple interest. After %d years the interest was %s. How much did %s deposit?" % (name, R, T, rs(I), he)
    else:
        q = "What sum of money earns %s as simple interest in %d years at %d%% per annum?" % (rs(I), T, R)
    ans = rs(P)
    wrong = [
        (rs(I * 100 // R), "This forgets the years. %s is the interest for all %d years, so share it by %d first." % (rs(I), T, T), "%d ÷ %d × 100" % (I, R)),
        (rs(P + I), "This adds the interest. The question asks for the money put in at the start.", "%d ÷ %d ÷ %d × 100 + %d" % (I, T, R, I)),
        (rs(year * R), "This multiplies one year's interest by %d. Each ₹100 earns ₹%d, so divide by %d to count the hundreds." % (R, R, R),
         "%d ÷ %d × %d" % (I, T, R)),
    ]
    retry_unless(whole(F(I * 100, R)))
    hints = [
        "Find one year's interest first, then think: each ₹100 earns ₹%d of it." % R,
        "One year's interest is %s ÷ %d. How many ₹100s earn that much at %d%%?" % (rs(I), T, R),
        "A similar one: ₹240 interest in 4 years at 5%. One year ₹60; each ₹100 earns ₹5, so there are 12 hundreds: ₹1200.",
    ]
    steps = [
        "Interest for one year = %d ÷ %d = ₹%d." % (I, T, year),
        "Hundreds = %d ÷ %d = %d, because each ₹100 earns ₹%d." % (year, R, h, R),
        "Principal = %d × 100 = ₹%d." % (h, P),
        "So the sum deposited is %s." % ans,
    ]
    beats = [
        B("At %d per cent a year, some money earns %d rupees in %d years. How much money was it?" % (R, I, T),
          W("q", "%d%% a year for %d years gives %s interest" % (R, T, rs(I)), "given", True), W("q2", "Deposit = ?", label=True)),
        B("The interest came over %d years. Which sum gives one year's interest?" % T,
          ask=ASK(["%d ÷ %d" % (I, T), "%d × %d" % (I, T), "%d ÷ %d" % (I, R)], 0, "Simple interest is the same each year, so share it equally over the %d years." % T, rot=k)),
        B("%d divided by %d is %d rupees a year." % (I, T, year), W("s1", "%d ÷ %d = %d" % (I, T, year))),
        B("%d per cent a year means every 100 rupees earns %d." % (R, R), W("l1", "%d%% a year: every ₹100 earns ₹%d" % (R, R), label=True)),
        B("How many hundreds earn %d? %d divided by %d is %d hundreds." % (year, year, R, h), W("s2", "%d ÷ %d = %d" % (year, R, h))),
        B("%d hundreds is %d rupees." % (h, P), W("s3", "%d × 100 = %d" % (h, P), "answer")),
        formula_beat(P, R, T, I),
        B("So to find the money put in: one year's interest first, then count the hundreds that earn it."),
    ]
    note = "Yes! One year's interest is ₹%d, and %d hundreds earn ₹%d a year: ₹%d." % (year, h, year, P)
    return tpl, item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=("prin", P, R, T))


# ── 7. Two deposits compared ─────────────────────────────────────────────────

def m_compare(rng, k):
    tpl = "ab"[k % 2]
    P1 = rng.choice(range(10, 61)) * 100
    P2 = rng.choice(range(10, 61)) * 100
    R1, R2 = rng.sample([4, 5, 6, 8, 9, 10, 12], 2)
    T = rng.choice([2, 3, 4, 5])
    h1, h2 = P1 // 100, P2 // 100
    y1, y2 = h1 * R1, h2 * R2
    I1, I2 = y1 * T, y2 * T
    retry_unless(I1 > I2 and P1 != P2)
    D = I1 - I2
    need(D * 100 == P1 * R1 * T - P2 * R2 * T, "difference two ways")
    name, he, his, him = person(rng)
    if tpl == "a":
        q = "%s puts %s in Bank A at %d%% per annum and %s in Bank B at %d%% per annum, both at simple interest. In %d years, how much more interest does Bank A pay than Bank B?" % (
            name, rs(P1), R1, rs(P2), R2, T)
    else:
        q = "A school keeps %s in Bank A at %d%% per annum simple interest and %s in Bank B at %d%% per annum simple interest. How much more interest does Bank A give than Bank B in %d years?" % (
            rs(P1), R1, rs(P2), R2, T)
    ans = rs(D)
    wrong = [
        (rs(I1 + I2), "This adds the two interests. How much more means the difference: take away.", "%d × %d × %d ÷ 100 + %d × %d × %d ÷ 100" % (P1, R1, T, P2, R2, T)),
        (rs(y1 - y2), "This is the difference for one year only. The money stays %d years." % T, "%d × %d ÷ 100 − %d × %d ÷ 100" % (P1, R1, P2, R2)),
        (rs(I1), "This is all of Bank A's interest. Take Bank B's interest away from it.", "%d × %d × %d ÷ 100" % (P1, R1, T)),
        (rs(I2), "This is Bank B's interest. The question asks for the difference.", "%d × %d × %d ÷ 100" % (P2, R2, T)),
    ]
    hints = [
        "Work out each bank's interest on its own, then compare.",
        "Bank A: %d hundreds earn ₹%d each a year. Bank B: %d hundreds earn ₹%d each a year." % (h1, R1, h2, R2),
        "A similar one: ₹1000 at 5% for 2 years earns ₹100; ₹500 at 6% for 2 years earns ₹60; the first pays ₹40 more.",
    ]
    steps = [
        "Bank A: %d × %d = ₹%d a year, so %d × %d = ₹%d." % (h1, R1, y1, y1, T, I1),
        "Bank B: %d × %d = ₹%d a year, so %d × %d = ₹%d." % (h2, R2, y2, y2, T, I2),
        "Difference = %d − %d = ₹%d." % (I1, I2, D),
        "So Bank A pays %s more." % ans,
    ]
    beats = [
        B("%d rupees in Bank A at %d per cent, and %d rupees in Bank B at %d per cent, for %d years. How much more does Bank A pay?" % (P1, R1, P2, R2, T),
          W("q", "Bank A: %s at %d%%. Bank B: %s at %d%%" % (rs(P1), R1, rs(P2), R2), "given", True),
          W("q2", "T = %d years. How much more from Bank A?" % T, "given", True)),
        B("Bank A first. %d hundreds earn %d each a year: %d times %d is %d, and %d years give %d." % (h1, R1, h1, R1, y1, T, I1),
          W("s1", "%d × %d = %d" % (h1, R1, y1)), W("s2", "%d × %d = %d" % (y1, T, I1))),
        B("Now Bank B. %d divided by 100 is %d hundreds. They earn %d each a year: %d times %d is %d, and %d years give %d." % (P2, h2, R2, h2, R2, y2, T, I2),
          W("s3", "%d ÷ 100 = %d" % (P2, h2)), W("s4", "%d × %d = %d" % (h2, R2, y2)), W("s5", "%d × %d = %d" % (y2, T, I2))),
        B("How much more does Bank A pay? Which sum tells us?",
          ask=ASK(["%d − %d" % (I1, I2), "%d + %d" % (I1, I2), "just %d" % I1], 0, "How much more means the difference: take the smaller away from the bigger.", rot=k)),
        B("%d minus %d is %d rupees." % (I1, I2, D), W("s6", "%d − %d = %d" % (I1, I2, D), "answer")),
        B("Check with the formula: %d times %d times %d, divided by 100, is %d, and %d times %d times %d, divided by 100, is %d." % (P1, R1, T, I1, P2, R2, T, I2),
          W("c0", "Interest = P × R × T ÷ 100", label=True),
          W("c1", "%d × %d × %d ÷ 100 = %d" % (P1, R1, T, I1)), W("c2", "%d × %d × %d ÷ 100 = %d" % (P2, R2, T, I2))),
        B("So Bank A pays %d rupees more. More money does not always mean more interest: the rate counts too." % D),
    ]
    note = "Yes! Bank A pays ₹%d and Bank B ₹%d, so %d − %d = ₹%d more." % (I1, I2, I1, I2, D)
    return tpl, item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=("cmp", P1, P2, R1, R2, T))


# ── 8. Money in two parts ────────────────────────────────────────────────────

def m_two_parts(rng, k):
    tpl = "ab"[k % 2]
    P = rng.choice(range(20, 101)) * 100
    P1 = rng.choice(range(5, P // 100 - 4)) * 100
    P2 = P - P1
    R1, R2 = rng.sample([4, 5, 6, 8, 10, 12], 2)
    T = rng.choice([2, 3, 4, 5])
    I1 = P1 * R1 * T // 100
    I2 = P2 * R2 * T // 100
    I = I1 + I2
    need(I == T * ((P1 // 100) * R1 + (P2 // 100) * R2), "two parts two ways")
    name, he, his, him = person(rng)
    q = "%s has %s. %s puts %s in one bank at %d%% per annum and the rest in another bank at %d%% per annum, both at simple interest. How much interest does %s earn in all in %d years?" % (
        name, rs(P), cap(he), rs(P1), R1, R2, he, T)
    ans = rs(I)
    wrong = [
        (rs(P * R1 * T // 100), "This puts all %s at %d%%. Only %s earns that rate; the rest earns %d%%." % (rs(P), R1, rs(P1), R2), "%d × %d × %d ÷ 100" % (P, R1, T)),
        (rs(P1 * R1 * T // 100 + P1 * R2 * T // 100), "This puts %s in the second bank too. The second bank holds the rest: %d − %d." % (rs(P1), P, P1),
         "%d × %d × %d ÷ 100 + %d × %d × %d ÷ 100" % (P1, R1, T, P1, R2, T)),
        (rs(I // T), "This is the interest for one year only. It comes every year for %d years." % T, "%d × %d ÷ 100 + %d × %d ÷ 100" % (P1, R1, P2, R2)),
        (rs(P * R2 * T // 100), "This puts all %s at %d%%." % (rs(P), R2), "%d × %d × %d ÷ 100" % (P, R2, T)),
    ]
    hints = [
        "First find how much goes to the second bank. Then find each bank's interest on its own.",
        "The second bank gets %s − %s. Work out one year's interest in each bank." % (rs(P), rs(P1)),
        "A similar one: ₹3000, with ₹1000 at 5% and the rest at 4% for 2 years. ₹50 and ₹80 a year, so ₹260 in 2 years.",
    ]
    steps = [
        "Second bank = %d − %d = ₹%d." % (P, P1, P2),
        "First bank: %d × %d × %d ÷ 100 = ₹%d." % (P1, R1, T, I1),
        "Second bank: %d × %d × %d ÷ 100 = ₹%d." % (P2, R2, T, I2),
        "Total interest = %d + %d = ₹%d." % (I1, I2, I),
    ]
    beats = [
        B("%s splits %d rupees: %d in one bank at %d per cent, and the rest at %d per cent, for %d years." % (name, P, P1, R1, R2, T),
          W("q", "Bank A: %s at %d%%. Bank B: the rest of %s at %d%%" % (rs(P1), R1, rs(P), R2), "given", True),
          W("q2", "T = %d years. Total interest = ?" % T, "given", True)),
        B("How much goes to the second bank?",
          ask=ASK(["%d − %d" % (P, P1), "%d" % P1, "%d + %d" % (P, P1)], 0, "The rest is what is left after %d is taken out of %d." % (P1, P), rot=k)),
        B("%d minus %d is %d." % (P, P1, P2), W("s0", "%d − %d = %d" % (P, P1, P2))),
        B("Bank A: %d hundreds earn %d each a year, which is %d, and %d years give %d." % (P1 // 100, R1, P1 // 100 * R1, T, I1),
          W("s1", "%d × %d = %d" % (P1 // 100, R1, P1 // 100 * R1)), W("s2", "%d × %d = %d" % (P1 // 100 * R1, T, I1))),
        B("Bank B: %d divided by 100 is %d hundreds. They earn %d each a year, which is %d, and %d years give %d." % (P2, P2 // 100, R2, P2 // 100 * R2, T, I2),
          W("s3", "%d ÷ 100 = %d" % (P2, P2 // 100)), W("s4", "%d × %d = %d" % (P2 // 100, R2, P2 // 100 * R2)),
          W("s5", "%d × %d = %d" % (P2 // 100 * R2, T, I2))),
        B("Together: %d plus %d is %d rupees." % (I1, I2, I), W("s6", "%d + %d = %d" % (I1, I2, I), "answer")),
        B("Check with the formula: %d times %d times %d, divided by 100, is %d, and %d times %d times %d, divided by 100, is %d." % (P1, R1, T, I1, P2, R2, T, I2),
          W("c0", "Interest = P × R × T ÷ 100", label=True),
          W("c1", "%d × %d × %d ÷ 100 = %d" % (P1, R1, T, I1)), W("c2", "%d × %d × %d ÷ 100 = %d" % (P2, R2, T, I2))),
        B("So with two banks, work out each bank on its own, then add the two interests."),
    ]
    note = "Yes! ₹%d earns ₹%d and ₹%d earns ₹%d, so ₹%d in all." % (P1, I1, P2, I2, I)
    return tpl, item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=("two", P, P1, R1, R2, T))


# (type id, difficulty, how many, function)
TYPES = [
    ("amount-after-years", "Medium", 2, m_amount),
    ("interest-for-years", "Medium", 2, m_interest),
    ("interest-for-months", "Medium", 2, m_months),
    ("find-the-rate", "Medium", 2, m_rate),
    ("find-the-time", "Medium", 2, m_time),
    ("find-the-principal", "Medium", 2, m_principal),
    ("compare-two-deposits", "Medium", 2, m_compare),
    ("money-in-two-parts", "Medium", 1, m_two_parts),
]
