"""Grade 4 Number System & Place Value: new exam-style questions (writer A, Release 4.1).

Question types (modelled on the kinds the real papers ask, not their text or numbers):
  pv_difference    difference between the place values of two digits in a number
  pv_face          place value and face value of digits: their difference, or a product of the two
  swap_difference  two digits change places: the difference between the new and the old number
  pv_times         the place value of one digit is how many times the place value of another
  digits_extreme   greatest or smallest number from given digits with a rule (even, odd, a digit in a set place)
  greatest_smallest  difference (or sum) of the greatest and the smallest number made from given digits
  clue_number      the number from clues about its places, given out of order
  pv_in_greatest   the place value of a digit in the greatest (or smallest) of several numbers
  number_name      an Indian number name written in figures, with zeros that hold places
"""
import itertools

from lib import ANS, ASK, B, CIRC, FIG, GIVEN, LB, Q, UL, W, ind, pick, similar, slip

TOPIC = "gr4_numbers"

PLACE = ["ones", "tens", "hundreds", "thousands", "ten-thousands", "lakhs", "ten-lakhs"]


def where(n, d, nth=1):
    """Index from the right of the nth occurrence (from the left) of digit d in n."""
    s = str(n)
    idx = [i for i, c in enumerate(s) if c == str(d)]
    assert len(idx) >= nth, (n, d)
    return len(s) - 1 - idx[nth - 1]


def pv(n, i):
    """Place value of the digit i seats from the right."""
    return int(str(n)[len(str(n)) - 1 - i]) * 10 ** i


def pv2(n, i):
    """The same place value a second way: keep that digit and put 0 in every other seat."""
    s = str(n)
    j = len(s) - 1 - i
    return int("".join(c if k == j else "0" for k, c in enumerate(s)))


def dl(n, i):
    """placeChart highlight id for the digit i seats from the right."""
    return "d%d" % (len(str(n)) - 1 - i)


def chart(n, note, *idx):
    spec = {"kind": "placeChart", "number": str(n), "highlight": [dl(n, i) for i in idx]}
    if note:
        spec["note"] = note
    return FIG("f1", spec)


def near_places(i):
    """Two other place names next to place i, for a choose beat."""
    cands = [j for j in (i + 1, i - 1, i + 2, i - 2) if 0 <= j < len(PLACE)]
    return [PLACE[j] for j in cands[:2]]


def seat_times(i):
    return "1" if i == 0 else ind(10 ** i)


def islip(made, note):
    """slip() for whole numbers written with Indian commas: the option is the value of `made`
    (worked out by the notes rule's parser), and "{sum}" becomes "made = value", both with commas."""
    text, _ = slip(made.replace(",", ""), "{sum}")
    v = int(text)
    return ind(v), note.replace("{sum}", "%s = %s" % (made, ind(v)))


def expand(num):
    """A number as the sum of what its digits are worth: 86431 -> '80,000 + 6,000 + 400 + 30 + 1'."""
    s = str(int(num))
    terms = [ind(int(c) * 10 ** (len(s) - 1 - k)) for k, c in enumerate(s) if c != "0"]
    assert len(terms) > 1, num
    return " + ".join(terms)


def distinct(ans, cands, k=3):
    out = []
    for v, note in cands:
        if v is None or note is None:
            continue
        if str(v) != str(ans) and str(v) not in [str(x) for x, _ in out]:
            out.append((v, note))
    assert len(out) >= k, (ans, cands)
    return out[:k]


# ── pv_difference ───────────────────────────────────────────────────────────

def pv_difference(n, da, db, diff):
    s = str(n)
    assert s.count(str(da)) == 1 and s.count(str(db)) == 1
    ia, ib = where(n, da), where(n, db)
    pa, pb = pv(n, ia), pv(n, ib)
    assert pa == pv2(n, ia) and pb == pv2(n, ib) and pa > pb
    ans = pa - pb
    key = "pvd%d_%d_%d" % (n, da, db)
    text = pick(key, ["What is the difference between the place values of %d and %d in %s?" % (da, db, ind(n)),
                      "In the number %s, find the difference between the place value of %d and the place value of %d." % (ind(n), da, db)])
    wrong = distinct(ans, [
        islip("%s + %s" % (ind(pa), ind(pb)), "That adds the two place values: {sum}. Difference means take away."),
        islip("%s − %d" % (ind(pa), db), "That takes away the face value of %d: {sum}. We need its place value, %s." % (db, ind(pb))) if ib > 0 else (None, None),
        islip("%s − %s" % (ind(pa // 10), ind(pb)), "This counts the %d one seat too low, as %s: {sum}. It is in the %s place, so it is worth %s." % (
            da, ind(pa // 10), PLACE[ia], ind(pa))) if pa // 10 > pb else (None, None),
        islip("%d − %d" % (da, db), "That uses only the digits: {sum}. Each digit is worth more because of its seat.") if da > db else (None, None),
        islip("%s − %s" % (ind(pa * 10), ind(pb)), "This puts the %d one seat too high, as %s: {sum}. It is in the %s place, so it is worth %s." % (
            da, ind(pa * 10), PLACE[ia], ind(pa))),
    ])
    hints = [
        "Place value = the digit × the value of its place. Count the places from the right.",
        "Find the place value of %d and the place value of %d, then subtract the smaller from the bigger." % (da, db),
        similar([ans], "A similar one: in 53,418 the place values of 3 and 1 are 3,000 and 10, and 3,000 − 10 = 2,990.",
                "A similar one: in 62,745 the place values of 2 and 4 are 2,000 and 40, and 2,000 − 40 = 1,960."),
    ]
    steps = [
        ("The %d is in the %s place, so its place value is %d × %s = %s." % (da, PLACE[ia], da, seat_times(ia), ind(pa)), ""),
        ("The %d is in the %s place, so its place value is %d × %s = %s." % (db, PLACE[ib], db, seat_times(ib), ind(pb)), ""),
        ("Difference: %s − %s = %s." % (ind(pa), ind(pb), ind(ans)), ""),
    ]
    beats = [
        B("In %s we want the place value of the %d, the place value of the %d, and then the difference between them." % (ind(n), da, db),
          GIVEN("l1", "%s: place value of %d − place value of %d = ?" % (ind(n), da, db)),
          chart(n, "Find the %d and the %d" % (da, db), ia, ib)),
        ASK(key, "Count the seats from the right. Which place is the %d in?" % da, PLACE[ia], near_places(ia),
            "Count from the right: ones, tens, hundreds, thousands, and on. The %d is digit number %d from the right, so it is in the %s place." % (da, ia + 1, PLACE[ia])),
        B("So the %d is worth %d times %s, which is %s." % (da, da, seat_times(ia), ind(pa)), W("l2", "%d × %s = %s" % (da, seat_times(ia), ind(pa)))),
        B("The %d is in the %s place, so it is worth %s." % (db, PLACE[ib], ind(pb)), W("l3", "%d × %s = %s" % (db, seat_times(ib), ind(pb)))),
        B("Difference means take away. %s minus %s is %s." % (ind(pa), ind(pb), ind(ans)), W("l4", "%s − %s = %s" % (ind(pa), ind(pb), ind(ans)))),
        B("So the difference is %s." % ind(ans), ANS("l5", ind(ans)), CIRC("l5", ind(ans))),
        B("Careful: %s is what you get by adding. The word difference always means take away." % ind(pa + pb),
          W("l6", "%s + %s = %s" % (ind(pa), ind(pb), ind(pa + pb)))),
    ]
    return Q("pv_difference", diff, text, ind(ans), wrong, "Yes! %s − %s = %s." % (ind(pa), ind(pb), ind(ans)), hints, steps, beats)


# ── pv_face ─────────────────────────────────────────────────────────────────

def pv_face(n, d, mode, d2, diff):
    s = str(n)
    assert s.count(str(d)) == 1
    i = where(n, d)
    p = pv(n, i)
    assert p == pv2(n, i)
    key = "pvf%d_%d_%s" % (n, d, mode)
    if mode == "diff":
        ans = p - d
        assert ans + d == p
        text = pick(key, ["What is the difference between the place value and the face value of %d in %s?" % (d, ind(n)),
                          "In %s, by how much is the place value of %d more than its face value?" % (ind(n), d)])
        wrong = distinct(ans, [
            islip("%d × %s" % (d, seat_times(i)), "That is the place value alone: {sum}. Now take away the face value, %d." % d),
            islip("%s + %d" % (ind(p), d), "That adds the two values: {sum}. Difference means take away."),
            islip("%s − %d" % (ind(p // 10), d), "This counts the %d one seat too low, as %s: {sum}. It is in the %s place, so it is worth %s." % (
                d, ind(p // 10), PLACE[i], ind(p))),
            islip("%s − %d" % (ind(p * 10), d), "This counts the %d one seat too high, as %s: {sum}. It is in the %s place, so it is worth %s." % (
                d, ind(p * 10), PLACE[i], ind(p))),
        ])
        hints = ["The face value of a digit is the digit itself. Its place value depends on its seat.",
                 "Find the place value of %d, then take away %d." % (d, d),
                 similar([ans], "A similar one: in 3,812 the 8 has place value 800 and face value 8, and 800 − 8 = 792.",
                         "A similar one: in 6,354 the 3 has place value 300 and face value 3, and 300 − 3 = 297.")]
        steps = [("Face value of %d = %d." % (d, d), ""),
                 ("The %d is in the %s place, so its place value is %d × %s = %s." % (d, PLACE[i], d, seat_times(i), ind(p)), ""),
                 ("Difference: %s − %d = %s." % (ind(p), d, ind(ans)), "")]
        beats = [
            B("In %s, the digit %d has two values: a place value and a face value. We want the difference between them." % (ind(n), d),
              GIVEN("l1", "%s: place value of %d − face value of %d = ?" % (ind(n), d, d)), chart(n, None, i)),
            ASK(key, "Which of these is the face value of the %d?" % d, d, [ind(p), ind(p * 10)],
                "Face value is the easy one. It is just the digit itself, wherever it sits. So the face value is %d." % d),
            B("The face value is simply %d." % d, LB("l2", "face value = %d" % d)),
            B("For the place value, find the seat. The %d is in the %s place. So it is %d times %s, which is %s." % (d, PLACE[i], d, seat_times(i), ind(p)),
              W("l3", "%d × %s = %s" % (d, seat_times(i), ind(p))), LB("l4", "place value = %s" % ind(p))),
            B("Now the difference: %s minus %d is %s." % (ind(p), d, ind(ans)), W("l5", "%s − %d = %s" % (ind(p), d, ind(ans))),
              ANS("l6", ind(ans)), CIRC("l6", ind(ans))),
            B("Careful: %s and %d are the two values, but the question wants the difference between them." % (ind(p), d)),
            B("So remember: place value uses the seat, and face value ignores it."),
        ]
        note = "Yes! %s − %d = %s." % (ind(p), d, ind(ans))
    else:
        assert s.count(str(d2)) == 1
        j = where(n, d2)
        p2 = pv(n, j)
        ans = p * d2
        assert ans == d * d2 * 10 ** i
        text = pick(key, ["What is the product of the place value of %d and the face value of %d in %s?" % (d, d2, ind(n)),
                          "In %s, multiply the place value of %d by the face value of %d. What do you get?" % (ind(n), d, d2)])
        wrong = distinct(ans, [
            islip("%s × %s" % (ind(p), ind(p2)), "That uses the place value of %d, %s: {sum}. The question asks for its face value, %d." % (d2, ind(p2), d2)),
            islip("%d × %d" % (d, d2), "That multiplies the two face values: {sum}. The %d needs its place value, %s." % (d, ind(p))),
            islip("%s + %d" % (ind(p), d2), "That adds: {sum}. Product means multiply."),
            islip("%s × %d" % (ind(p * 10), d2), "This counts the %d one seat too high, as %s: {sum}. It is in the %s place, so it is worth %s." % (
                d, ind(p * 10), PLACE[i], ind(p))),
        ])
        hints = ["Face value is the digit itself. Place value is the digit × the value of its place.",
                 "Find the place value of %d and the face value of %d, then multiply." % (d, d2),
                 similar([ans], "A similar one: in 5,163 the place value of 5 is 5,000 and the face value of 6 is 6, and 5,000 × 6 = 30,000.",
                         "A similar one: in 2,814 the place value of 2 is 2,000 and the face value of 4 is 4, and 2,000 × 4 = 8,000.")]
        steps = [("The %d is in the %s place, so its place value is %s." % (d, PLACE[i], ind(p)), ""),
                 ("The face value of %d is %d." % (d2, d2), ""),
                 ("Product: %s × %d = %s." % (ind(p), d2, ind(ans)), "")]
        beats = [
            B("In %s we need two things: the place value of the %d and the face value of the %d. Then we multiply them." % (ind(n), d, d2),
              GIVEN("l1", "%s: (place value of %d) × (face value of %d) = ?" % (ind(n), d, d2)), chart(n, None, i, j)),
            ASK(key, "The %d is in the %s place. What is its place value?" % (d, PLACE[i]), ind(p), [d, ind(p * 10)] if i > 0 else [ind(p * 10), ind(p * 100)],
                "Place value is the digit times the value of its seat. The %d sits in the %s place, so it is worth %s." % (d, PLACE[i], ind(p))),
            B("So its place value is %s." % ind(p), LB("l2", "place value of %d = %s" % (d, ind(p)))),
            B("Face value is just the digit itself. So the face value of %d is %d, wherever it sits." % (d2, d2), LB("l3", "face value of %d = %d" % (d2, d2))),
            B("Product means multiply. %d times %d is %d, so %s times %d is %s." % (d, d2, d * d2, ind(p), d2, ind(ans)),
              W("l4a", "%d × %d = %d" % (d, d2, d * d2)), W("l4", "%s × %d = %s" % (ind(p), d2, ind(ans))),
              ANS("l5", ind(ans)), CIRC("l5", ind(ans))),
            B("Careful: do not use %s for the %d. The question asks for its face value, not its place value." % (ind(p2), d2),
              LB("l6", "place value of %d = %s: not needed" % (d2, ind(p2)))),
            B("So: read which value is asked for each digit, and then do the sum."),
        ]
        note = "Yes! %s × %d = %s." % (ind(p), d2, ind(ans))
    return Q("pv_face", diff, text, ind(ans), wrong, note, hints, steps, beats)


# ── swap_difference ─────────────────────────────────────────────────────────

def swap_difference(n, a, b, diff):
    s = str(n)
    assert s.count(str(a)) == 1 and s.count(str(b)) == 1
    ia, ib = where(n, a), where(n, b)
    ih, il = max(ia, ib), min(ia, ib)
    x, y = int(s[len(s) - 1 - ih]), int(s[len(s) - 1 - il])   # x at the high seat, y at the low seat
    t = list(s)
    t[len(s) - 1 - ih], t[len(s) - 1 - il] = t[len(s) - 1 - il], t[len(s) - 1 - ih]
    new = int("".join(t))
    ans = abs(new - n)
    up = y > x
    big_seat = abs(y - x) * 10 ** ih
    small_seat = abs(y - x) * 10 ** il
    assert ans == big_seat - small_seat
    key = "sw%d_%d_%d" % (n, a, b)
    text = pick(key, ["In %s, the digits %d and %d change places. What is the difference between the new number and the old number?" % (ind(n), a, b),
                      "The digits %d and %d of %s are interchanged. Find the difference between the two numbers." % (a, b, ind(n))])
    hi_d, lo_d = max(x, y), min(x, y)
    wrong = distinct(ans, [
        islip("%s − %s" % (ind(hi_d * 10 ** ih), ind(lo_d * 10 ** ih)), "That counts only the %s seat: {sum}. The %s seat changed too." % (PLACE[ih], PLACE[il])),
        islip("%s + %s" % (ind(big_seat), ind(small_seat)), "That adds both changes: {sum}. One seat went up and the other went down, so take one from the other."),
        islip("%s − %s" % (ind(big_seat // 10), ind(small_seat)), "This counts the %s seat one place too low, as %s: {sum}. The change there is %s." % (
            PLACE[ih], ind(big_seat // 10), ind(big_seat))) if ih - 1 > il else (None, None),
        islip("%d − %d" % (hi_d, lo_d), "That is only the difference of the digits: {sum}. Each digit is worth more because of its seat."),
    ])
    hints = ["Write the new number under the old one. Only two seats change.",
             "One seat goes up and the other goes down. Find each change, then take the smaller from the bigger.",
             similar([ans], "A similar one: in 3,152 swap the 3 and the 5: 5,132 − 3,152 = 1,980, which is 2,000 − 20.",
                     "A similar one: in 4,261 swap the 4 and the 6: 6,241 − 4,261 = 1,980, which is 2,000 − 20.")]
    big, small = max(n, new), min(n, new)
    steps = [("The new number is %s." % ind(new), ""),
             ("The %s seat changes by %s and the %s seat by %s the other way." % (PLACE[ih], ind(big_seat), PLACE[il], ind(small_seat)), ""),
             ("Difference: %s − %s = %s, the same as %s − %s." % (ind(big_seat), ind(small_seat), ind(ans), ind(big), ind(small)), "")]
    beats = [
        B("Here is %s. We swap the %d and the %d, and then find the difference between the new number and the old one." % (ind(n), x, y),
          GIVEN("l1", "%s: swap the %d and the %d. Difference = ?" % (ind(n), x, y)), chart(n, "Swap the two marked digits", ih, il)),
        B("After the swap, the %d sits in the %s place and the %d sits in the %s place. The new number is %s." % (y, PLACE[ih], x, PLACE[il], ind(new)),
          LB("l2", "old: %s      new: %s" % (ind(n), ind(new)))),
        ASK(key, "Which number is bigger, the new one or the old one?", ind(big), [ind(small)],
            "Compare the %s digits. The bigger one there makes the bigger number." % PLACE[ih]),
    ]
    if up:
        beats += [
            B("Here is a quick way. Only two seats changed. The %s seat went from %d up to %d, so the number gained %s." % (PLACE[ih], x, y, ind(big_seat)),
              LB("l3", "%s: %d → %d    gain %s" % (PLACE[ih], x, y, ind(big_seat)))),
            B("But the %s seat went from %d down to %d, so the number lost %s. That is the part people forget!" % (PLACE[il], y, x, ind(small_seat)),
              LB("l4", "%s: %d → %d    lose %s" % (PLACE[il], y, x, ind(small_seat)))),
        ]
    else:
        beats += [
            B("Here is a quick way. Only two seats changed. The %s seat went from %d down to %d, so the number lost %s." % (PLACE[ih], x, y, ind(big_seat)),
              LB("l3", "%s: %d → %d    lose %s" % (PLACE[ih], x, y, ind(big_seat)))),
            B("But the %s seat went from %d up to %d, so it gained back %s. That is the part people forget!" % (PLACE[il], y, x, ind(small_seat)),
              LB("l4", "%s: %d → %d    gain %s" % (PLACE[il], y, x, ind(small_seat)))),
        ]
    beats += [
        B("So the difference is %s minus %s, which is %s." % (ind(big_seat), ind(small_seat), ind(ans)),
          W("l5", "%s − %s = %s" % (ind(big_seat), ind(small_seat), ind(ans))), ANS("l6", ind(ans)), CIRC("l6", ind(ans))),
        B("Check by subtracting the whole numbers. %s minus %s is %s as well." % (ind(big), ind(small), ind(ans)),
          W("l7", "%s − %s = %s" % (ind(big), ind(small), ind(ans)))),
        B("So when two digits swap, just look at the seats that changed: what was gained, and what was lost."),
    ]
    return Q("swap_difference", diff, text, ind(ans), wrong, "Yes! %s − %s = %s." % (ind(big), ind(small), ind(ans)), hints, steps, beats)


# ── pv_times ────────────────────────────────────────────────────────────────

def pv_times(n, a, b, diff):
    """a, b: (digit, nth occurrence). The place value of a is how many times the place value of b."""
    (da, na), (db, nb) = a, b
    ia, ib = where(n, da, na), where(n, db, nb)
    pa, pb = pv(n, ia), pv(n, ib)
    assert pa == pv2(n, ia) and pb == pv2(n, ib)
    ans, r = divmod(pa, pb)
    assert r == 0 and ans * pb == pa and ans > 1
    key = "pvt%d_%d_%d" % (n, ia, ib)
    same = da == db
    if same:
        text = "In %s, the place value of the %d in the %s place is how many times the place value of the %d in the %s place?" % (ind(n), da, PLACE[ia], db, PLACE[ib])
        given = "%s: (%d in %s) is ? times (%d in %s)" % (ind(n), da, PLACE[ia], db, PLACE[ib])
    else:
        assert str(n).count(str(da)) == 1 and str(n).count(str(db)) == 1
        text = pick(key, ["In %s, the place value of %d is how many times the place value of %d?" % (ind(n), da, db),
                          "How many times the place value of %d is the place value of %d in %s?" % (db, da, ind(n))])
        given = "%s: (value of %d) is ? times (value of %d)" % (ind(n), da, db)
    seat_ratio = 10 ** (ia - ib)
    assert seat_ratio == 10 ** ia // 10 ** ib
    wrong = distinct(ans, [
        islip("%s − %s" % (ind(pa), ind(pb)), "That is how much more, found by taking away: {sum}. How many times means divide."),
        islip("%s ÷ %s" % (ind(10 ** ia), ind(10 ** ib)), "That compares only the seats: {sum}. The digits are different, so use the place values %s and %s." % (
            ind(pa), ind(pb))) if not same else (None, None),
        islip("%s ÷ %s" % (ind(pa * 10), ind(pb)), "This puts the %d one seat too high, as %s: {sum}. Count the seats from the right again." % (da, ind(pa * 10))),
        islip("%s ÷ %s" % (ind(pa // 10), ind(pb)), "This puts the %d one seat too low, as %s: {sum}. Count the seats from the right again." % (
            da, ind(pa // 10))) if ans % 10 == 0 and ans // 10 > 1 else (None, None),
        islip("%d × %s" % (da, seat_times(ia)), "That is only the place value of the first digit: {sum}. Divide it by %s." % ind(pb)),
    ])
    hints = ["Find the place value of each digit first.",
             "How many times means divide: the first place value ÷ the second.",
             similar([ans], "A similar one: in 3,624 the 6 is worth 600 and the 2 is worth 20, and 600 ÷ 20 = 30.",
                     "A similar one: in 7,481 the 4 is worth 400 and the 8 is worth 80, and 400 ÷ 80 = 5.")]
    steps = [("The %d is worth %d × %s = %s." % (da, da, seat_times(ia), ind(pa)), ""),
             ("The %d is worth %d × %s = %s." % (db, db, seat_times(ib), ind(pb)), ""),
             ("%s ÷ %s = %s." % (ind(pa), ind(pb), ind(ans)), "")]
    # Cross off the zeros both place values end in.
    z = min(len(str(pa)) - len(str(pa).rstrip("0")), len(str(pb)) - len(str(pb).rstrip("0")))
    qa, qb = pa // 10 ** z, pb // 10 ** z
    assert qa // qb == ans and qa % qb == 0
    beats = [
        B("In %s we compare two digits, the %d and the %d. How many times the value of one is the value of the other?" % (ind(n), da, db),
          GIVEN("l1", given), chart(n, "Compare the two marked digits", ia, ib)),
        ASK(key, "Start with the %d in the %s place. What is it worth?" % (da, PLACE[ia]), ind(pa), [ind(pa * 10), da if ia > 0 else ind(pa * 100)],
            "Count the seats from the right. This %d sits in the %s place, so it is worth %s." % (da, PLACE[ia], ind(pa))),
        B("%d times %s is %s. And the %d is in the %s place, so it is worth %s." % (da, seat_times(ia), ind(pa), db, PLACE[ib], ind(pb)),
          W("l2", "%d × %s = %s" % (da, seat_times(ia), ind(pa))), W("l3", "%d × %s = %s" % (db, seat_times(ib), ind(pb)))),
        ASK(key + "d", "How many times asks how many lots of %s fit into %s. Which sum tells us?" % (ind(pb), ind(pa)),
            "%s ÷ %s" % (ind(pa), ind(pb)), ["%s − %s" % (ind(pa), ind(pb)), "%s × %s" % (ind(pa), ind(pb))],
            "Taking away tells us how much more. How many times is a division."),
    ]
    if z:
        beats.append(B("A neat trick: cross off the same number of zeros from both. That leaves %s divided by %s." % (ind(qa), ind(qb)),
                       W("l4", "%s ÷ %s = %s ÷ %s" % (ind(pa), ind(pb), ind(qa), ind(qb)))))
    beats.append(B("%s times %s is %s. So %s divided by %s is %s." % (ind(qb), ind(ans), ind(qa), ind(qa), ind(qb), ind(ans)),
                   W("l5", "%s ÷ %s = %s" % (ind(qa), ind(qb), ind(ans)))))
    beats.append(B("So the first value is %s times the second." % ind(ans), ANS("l6", ind(ans)), CIRC("l6", ind(ans))))
    beats.append(B("Check: %s times %s takes us back to %s." % (ind(pb), ind(ans), ind(pa)), W("l7", "%s × %s = %s" % (ind(pb), ind(ans), ind(pa)))))
    beats.append(B("So the plan: find what each digit is worth, then divide the first by the second."))
    return Q("pv_times", diff, text, ind(ans), wrong, "Yes! %s ÷ %s = %s." % (ind(pa), ind(pb), ind(ans)), hints, steps, beats)


# ── digits_extreme ──────────────────────────────────────────────────────────

def _ok(num, rule):
    if rule is None:
        return True
    if rule == "even":
        return num[-1] in "02468"
    if rule == "odd":
        return num[-1] in "13579"
    kind, d, i = rule
    return num[len(num) - 1 - i] == str(d)


def digits_extreme(ds, want, rule, diff):
    """ds: the digits, each used once, all of them. want 'greatest' or 'smallest'. rule None, 'even', 'odd' or ('fixed', d, i)."""
    nd = len(ds)
    valid = sorted({"".join(map(str, p)) for p in itertools.permutations(ds) if p[0] != 0 and _ok("".join(map(str, p)), rule)}, key=int)
    ans = valid[-1] if want == "greatest" else valid[0]
    runner = valid[-2] if want == "greatest" else valid[1]
    # Second way: build it seat by seat.
    rest = sorted(ds, reverse=(want == "greatest"))
    seats = [None] * nd
    if rule in ("even", "odd"):
        par = [d for d in ds if (d % 2 == 0) == (rule == "even")]
        last = min(par) if want == "greatest" else (max(par) if len(par) > 1 or par[0] != 0 else par[0])
        if want == "smallest":
            # the smallest suitable digit for the end that still leaves a non-zero lead
            for c in sorted(par, reverse=True):
                left = list(ds)
                left.remove(c)
                if any(v != 0 for v in left):
                    last = c
                    break
        seats[-1] = last
        rest.remove(last)
    elif rule:
        _, d, i = rule
        seats[nd - 1 - i] = d
        rest.remove(d)
    for k in range(nd):
        if seats[k] is None:
            pickd = rest[0]
            if k == 0 and pickd == 0:
                pickd = next(v for v in rest if v != 0)
            seats[k] = pickd
            rest.remove(pickd)
    built = "".join(map(str, seats))
    assert built == ans, (ds, want, rule, built, ans)
    free = sorted({"".join(map(str, p)) for p in itertools.permutations(ds) if p[0] != 0}, key=int)
    free_best = free[-1] if want == "greatest" else free[0]
    key = "de%s%s%s" % (ds, want, rule)
    dl_ = ", ".join(map(str, ds))
    if rule in ("even", "odd"):
        text = "Using each of the digits %s exactly once, what is the %s %d-digit %s number?" % (dl_, want, nd, rule)
        given = "Digits %s: %s %d-digit %s number = ?" % (dl_, want, nd, rule.upper())
    elif rule:
        _, d, i = rule
        text = "Using each of the digits %s exactly once, what is the %s %d-digit number with %d in the %s place?" % (dl_, want, nd, d, PLACE[i])
        given = "Digits %s: %s number, %d in %s" % (dl_, want, d, PLACE[i])
    else:
        text = "Using each of the digits %s exactly once, what is the %s %d-digit number?" % (dl_, want, nd)
        given = "Digits %s: %s %d-digit number = ?" % (dl_, want, nd)
    cands = []
    if rule in ("even", "odd"):
        broken = lambda num: "it ends in %s, so it is not %s" % (num[-1], rule)
    elif rule:
        broken = lambda num: "it has %s in the %s place, not %d" % (num[len(num) - 1 - rule[2]], PLACE[rule[2]], rule[1])
    keeps = "It keeps the rule" if rule else "It uses each digit once"
    if free_best != ans:
        cands.append(islip(expand(free_best), "That is the %s number from these digits: {sum}. But %s." % (want, broken(free_best))))
    cands.append(islip(expand(runner), "%s: {sum}. But %s is %s." % (keeps, ind(int(ans)), "greater" if want == "greatest" else "smaller")))
    if 0 in ds and want == "smallest":
        lead0 = "".join(map(str, sorted(ds)))
        alt = lead0[1] + lead0[0] + lead0[2:]
        nz = [c for c in sorted(ds) if c != 0]
        up = str(nz[0]) + "".join(map(str, nz[1:])) + "0"
        if _ok(up, rule):
            cands.append(islip(expand(up), "That puts the 0 last: {sum}. The 0 can sit right behind the first digit, which makes the number smaller."))
    others = [v for v in valid if v not in (ans, runner)]
    far = others[len(others) // 2] if others else None
    if far:
        cands.append(islip(expand(far), "%s: {sum}. But it is not the %s: put the %s digits in the highest seats." % (
            keeps, want, "biggest" if want == "greatest" else "smallest")))
    wrong = distinct(ind(int(ans)), cands)
    hints = ["For the greatest number, the biggest digits go in the highest seats; for the smallest, the smallest digits do (but never 0 first).",
             ("First decide which digit must go in the ones place so the number is %s." % rule) if rule in ("even", "odd")
             else ("Put the %d in the %s place first, then fill the other seats." % (rule[1], PLACE[rule[2]])) if rule else "Remember a number cannot start with 0.",
             similar([ans], "A similar one: from 3, 8, 1, 6 the greatest 4-digit odd number is 8631.", "A similar one: from 2, 7, 5, 4 the greatest 4-digit odd number is 7425.")]
    steps = []
    if rule in ("even", "odd"):
        steps.append(("An %s number ends in an %s digit, so the ones place takes %d." % (rule, rule, seats[-1]), ""))
    elif rule:
        steps.append(("The %d goes in the %s place." % (rule[1], PLACE[rule[2]]), ""))
    else:
        steps.append(("Put the digits in %s order%s." % ("falling" if want == "greatest" else "rising", ", but 0 cannot go first" if 0 in ds else ""), ""))
    steps.append(("The other seats take the remaining digits, %s first%s." % ("biggest" if want == "greatest" else "smallest", " (0 never first)" if 0 in ds and want == "smallest" else ""), ""))
    steps.append(("So the number is %s." % ind(int(ans)), ""))
    blank = "   ".join(["_"] * nd)
    beats = [B("We use %s, once each. We want the %s %d-digit number%s." % (dl_, want, nd, (", and it must be %s" % rule) if rule in ("even", "odd") else (
        ", with the %d in the %s place" % (rule[1], PLACE[rule[2]])) if rule else ""), GIVEN("l1", given))]
    if rule in ("even", "odd"):
        par = [d for d in ds if (d % 2 == 0) == (rule == "even")]
        right = say_digits(par)
        opp = [d for d in ds if d not in par]
        beats.append(ASK(key, "An %s number must end in an %s digit. Which of our digits are %s?" % (rule, rule, rule), right,
                         [say_digits(opp), say_digits(sorted(ds)[:2]) if say_digits(sorted(ds)[:2]) not in (right, say_digits(opp)) else say_digits(sorted(ds)[-2:])],
                         "The %s digits here are %s." % (rule, right)))
        seat = ["_"] * nd
        seat[-1] = str(seats[-1])
        if len(par) > 1:
            why = ("To keep the number as big as we can, the smaller one, %d, goes at the end, so the bigger ones stay up front." if want == "greatest"
                   else "To keep the number as small as we can, the bigger one, %d, goes at the end, so the smaller ones lead.") % seats[-1]
        else:
            why = "Only %d will do, so %d has to go in the ones seat." % (seats[-1], seats[-1])
        beats.append(B(why, LB("l2", "   ".join(seat))))
    elif rule:
        _, d, i = rule
        seat = ["_"] * nd
        seat[nd - 1 - i] = str(d)
        beats.append(B("In a %d-digit number, the %s place is seat number %d from the left. So the %d goes there first." % (nd, PLACE[i], nd - i, d), LB("l2", "   ".join(seat))))
    else:
        beats.append(B("Let us set out %d empty seats." % nd, LB("l2", blank)))
    lead = seats[0]
    lead_others = [v for v in sorted(set(ds) - {lead})][:2]
    if want == "smallest" and 0 in ds and 0 not in lead_others:
        lead_others = [0] + lead_others[:1]
    beats.append(ASK(key + "f", "Now the first seat. Which digit goes there?", lead, lead_others,
                     ("A number cannot start with 0. So the first seat takes the smallest of the other digits, %d." % lead) if want == "smallest" and 0 in ds
                     else "The first seat is the highest place, so it takes the %s digit we can use there, %d." % ("biggest" if want == "greatest" else "smallest", lead)))
    fill = list(seats)
    beats.append(B("The other digits fill the seats in between, %s first." % ("biggest" if want == "greatest" else "smallest"), LB("l3", "   ".join(map(str, fill)))))
    beats.append(B("So the number is %s." % ind(int(ans)), ANS("l4", ind(int(ans))), CIRC("l4", ind(int(ans))),
                   FIG("f1", {"kind": "placeChart", "number": ans})))
    if free_best != ans:
        beats.append(B("Careful: %s is the %s number from these digits, but it breaks the rule. The rule comes first." % (ind(int(free_best)), want),
                       LB("l5", "%s: breaks the rule" % ind(int(free_best)))))
    else:
        beats.append(B("Careful: %s also fits, but %s is %s." % (ind(int(runner)), ind(int(ans)), "greater" if want == "greatest" else "smaller"),
                       W("l5", "%s %s %s" % (ind(int(ans)), ">" if want == "greatest" else "<", ind(int(runner))))))
    return Q("digits_extreme", diff, text, ind(int(ans)), wrong, "Yes! %s is the %s one that keeps the rule." % (ind(int(ans)), want), hints, steps, beats)


def say_digits(ds):
    ds = list(ds)
    if len(ds) == 1:
        return "only %d" % ds[0]
    return ", ".join(map(str, ds[:-1])) + " and %d" % ds[-1]


# ── greatest_smallest ───────────────────────────────────────────────────────

def greatest_smallest(ds, op, diff):
    nd = len(ds)
    perms = sorted({int("".join(map(str, p))) for p in itertools.permutations(ds) if p[0] != 0})
    g, s = perms[-1], perms[0]
    assert g == int("".join(map(str, sorted(ds, reverse=True))))
    ans = g - s if op == "−" else g + s
    key = "gs%s%s" % (ds, op)
    dl_ = ", ".join(map(str, ds))
    word = "difference" if op == "−" else "sum"
    text = pick(key, ["What is the %s of the greatest and the smallest %d-digit numbers that can be made using each of the digits %s once?" % (word, nd, dl_),
                      "Using each of %s exactly once, make the greatest and the smallest %d-digit numbers. What is their %s?" % (dl_, nd, word)])
    cands = []
    if 0 in ds:
        s0 = int("".join(map(str, sorted(ds))))   # the 0 put first: too few digits
        nz = sorted(d for d in ds if d != 0)
        s_end = int("".join(map(str, nz)) + "0")
        cands.append(islip("%s %s %s" % (ind(g), op, ind(s0)), "That takes %s as the smallest: {sum}. But a number cannot start with 0, so the smallest is %s." % (ind(s0), ind(s))))
        cands.append(islip("%s %s %s" % (ind(g), op, ind(s_end)), "That takes %s as the smallest: {sum}. The 0 can sit right behind the first digit: %s is smaller." % (ind(s_end), ind(s))))
    cands.append(islip("%s %s %s" % (ind(g), "+" if op == "−" else "−", ind(s)), "That %s the two numbers: {sum}. The question asks for their %s." % (
        "adds" if op == "−" else "takes away", word)))
    cands.append(islip(expand(s), "That is only the smallest number: {sum}. The question wants the %s." % word))
    cands.append(islip(expand(g), "That is only the greatest number: {sum}. The question wants the %s." % word))
    wrong = distinct(ind(ans), cands)
    hints = ["For the greatest number, write the digits from biggest to smallest.",
             "For the smallest, start with the smallest digit that is not 0; a 0 can come second." if 0 in ds else "For the smallest, write the digits from smallest to biggest.",
             similar([ans], "A similar one: from 4, 0, 6, 2 the greatest is 6420 and the smallest is 2046, so the difference is 4374.",
                     "A similar one: from 5, 0, 8, 3 the greatest is 8530 and the smallest is 3058, so the difference is 5472.")]
    steps = [("Greatest: %s." % ind(g), ""), ("Smallest: %s." % ind(s), ""),
             ("%s: %s %s %s = %s." % (word.capitalize(), ind(g), op, ind(s), ind(ans)), "")]
    beats = [
        B("Two numbers to build from %s, each digit once. Then we find their %s." % (dl_, word),
          GIVEN("l1", "Digits %s: greatest %s smallest = ?" % (dl_, op))),
        B("For the greatest, start with the biggest digit and step down. That makes %s." % ind(g), LB("l2", "greatest: %s" % ind(g))),
    ]
    if 0 in ds:
        nz = sorted(d for d in ds if d != 0)
        beats.append(ASK(key, "For the smallest, the first digit must be %d, because a number cannot start with 0. What is the best digit for the second seat?" % nz[0],
                         0, [nz[0], nz[1]] if nz[0] != nz[1] else [nz[1], nz[-1]],
                         "0 cannot go first, but it is welcome in the second seat, and it is the smallest digit there is."))
        beats.append(B("This is the key idea. Zero cannot lead, but it can sit right behind the %d. So the smallest is %s." % (nz[0], ind(s)), LB("l3", "smallest: %s" % ind(s))))
    else:
        beats.append(ASK(key, "For the smallest, which digit goes first?", min(ds), [max(ds), sorted(ds)[1]],
                         "The smallest number starts with the smallest digit, %d." % min(ds)))
        beats.append(B("Start with the smallest digit and step up. So the smallest is %s." % ind(s), LB("l3", "smallest: %s" % ind(s))))
    beats.append(B("Now %s. %s %s %s is %s." % ("subtract" if op == "−" else "add", ind(g), "minus" if op == "−" else "plus", ind(s), ind(ans)),
                   W("l4", "%s %s %s = %s" % (ind(g), op, ind(s), ind(ans)))))
    beats.append(B("The %s is %s." % (word, ind(ans)), ANS("l5", ind(ans)), CIRC("l5", ind(ans))))
    if op == "−":
        beats.append(B("Check by adding back: %s plus %s is %s." % (ind(ans), ind(s), ind(g)), W("l6", "%s + %s = %s" % (ind(ans), ind(s), ind(g)))))
    else:
        beats.append(B("Check by taking back: %s minus %s is %s." % (ind(ans), ind(s), ind(g)), W("l6", "%s − %s = %s" % (ind(ans), ind(s), ind(g)))))
    beats.append(B("Careful: %s is one of the choices, but that is only the smallest number. The question wants the %s." % (ind(s), word)))
    return Q("greatest_smallest", diff, text, ind(ans), wrong, "Yes! %s %s %s = %s." % (ind(g), op, ind(s), ind(ans)), hints, steps, beats)


# ── clue_number ─────────────────────────────────────────────────────────────

def clue_number(num, order, diff, extra=None):
    """num: the answer. order: the seat indices (from the right) in the order the clues are told.
    extra: optional (i, j, k) clue 'the digit at seat i is k more than the digit at seat j' replacing seat i's own clue."""
    s = str(num)
    nd = len(s)
    dig = {i: int(s[nd - 1 - i]) for i in range(nd)}
    assert sorted(order) == list(range(nd))

    def seat_name(i):
        if i == nd - 1:
            return "the greatest place"
        if i == 0:
            return "the least place"
        return "the %s place" % PLACE[i]

    clues = []
    for i in order:
        if extra and i == extra[0]:
            _, j, k = extra
            assert dig[i] == dig[j] + k
            clues.append("the %s digit is %d more than the %s digit" % (PLACE[i], k, PLACE[j]))
        else:
            clues.append("%d is in %s" % (dig[i], seat_name(i)))
    text = "A %d-digit number has these clues: %s. What is the number?" % (nd, "; ".join(clues))
    # Second way: rebuild from the clues.
    seats = {}
    for i in order:
        if not (extra and i == extra[0]):
            seats[i] = dig[i]
    if extra:
        seats[extra[0]] = seats[extra[1]] + extra[2]
    rebuilt = int("".join(str(seats[i]) for i in range(nd - 1, -1, -1)))
    assert rebuilt == num
    told = "".join(str(dig[i]) for i in order)
    key = "cl%d" % num
    gl = [(i, dig[i]) for i in range(nd)]
    swapped = dict(dig)
    swapped[nd - 1], swapped[0] = dig[0], dig[nd - 1]
    swap_num = int("".join(str(swapped[i]) for i in range(nd - 1, -1, -1)))
    cands = [islip(expand(told), "That writes the digits in the order the clues were told: {sum}. Each digit must go to the seat its clue names.")]
    if swapped[nd - 1] != 0:
        cands.append(islip(expand(swap_num), "This mixes up the greatest place and the least place: {sum}. The greatest place is at the far left."))
    # one middle pair swapped
    a_, b_ = 1, 2
    sw2 = dict(dig)
    sw2[a_], sw2[b_] = dig[b_], dig[a_]
    cands.append(islip(expand("".join(str(sw2[i]) for i in range(nd - 1, -1, -1))), "This swaps the %s and %s digits: {sum}. The clues put %d in the %s place and %d in the %s place." % (
        PLACE[a_], PLACE[b_], dig[b_], PLACE[b_], dig[a_], PLACE[a_])))
    if extra:
        i, j, k = extra
        sw3 = dict(dig)
        if dig[j] - k >= 0:
            # The slip: k less instead of k more.
            sw3[i] = dig[j] - k
            note3 = "That makes the %s digit %d less than the %s digit, %d − %d = %d: {sum}. It is %d more: %d + %d = %d." % (
                PLACE[i], k, PLACE[j], dig[j], k, dig[j] - k, k, dig[j], k, dig[i])
        else:
            # The slip: the clue's own number, k, written as the digit.
            sw3[i] = k
            note3 = "That puts the clue's %d itself in the %s place: {sum}. The %s digit is %d more than the %s digit: %d + %d = %d." % (
                k, PLACE[i], PLACE[i], k, PLACE[j], dig[j], k, dig[i])
        assert sw3[i] != dig[i]
        cands.insert(1, islip(expand("".join(str(sw3[x]) for x in range(nd - 1, -1, -1))), note3))
    wrong = distinct(ind(num), cands)
    hints = ["Draw %d empty seats and name them from the right: ones, tens, hundreds, and so on." % nd,
             "The greatest place is the seat furthest to the left; the least place is the ones.",
             similar([num], "A similar one: 3 in the tens, 8 in the greatest place, 5 in the least place and 1 in the hundreds gives 8135.",
                     "A similar one: 2 in the tens, 9 in the greatest place, 4 in the least place and 7 in the hundreds gives 9724.")]
    steps = [("Set out %d seats: %s." % (nd, ", ".join(reversed(PLACE[:nd]))), ""),
             ("Put each digit in its own seat, whatever order the clues come in.", ""),
             ("Read the seats from left to right: %s." % ind(num), "")]
    heads = "   ".join(["TL", "L", "TTh", "Th", "H", "T", "O"][7 - nd:])
    beats = [
        B("We are building a %d-digit number from clues. Let us set out %d empty seats first." % (nd, nd),
          GIVEN("l1", "%d-digit number from the clues = ?" % nd), LB("l2", heads)),
        ASK(key, "One clue talks about the greatest place. In a %d-digit number, which seat is that?" % nd, PLACE[nd - 1], [PLACE[0], PLACE[nd - 2]],
            "The greatest place is the seat furthest to the left. In a %d-digit number that is the %s place." % (nd, PLACE[nd - 1])),
    ]
    first = ["_"] * nd
    first[0] = str(dig[nd - 1])
    first[-1] = str(dig[0])
    beats.append(B("So the %d goes in the %s seat. The least place is the ones, so the %d goes at the far right." % (dig[nd - 1], PLACE[nd - 1], dig[0]),
                   LB("l3", "   ".join(first))))
    mids = [i for i in order if i not in (0, nd - 1) and not (extra and i == extra[0])]
    says = ", ".join("%d in the %s" % (dig[i], PLACE[i]) for i in mids)
    if extra:
        i, j, k = extra
        part = ["_"] * nd
        for x in [nd - 1, 0] + mids:
            part[nd - 1 - x] = str(dig[x])
        beats.append(B("Now the other clues: %s." % says, LB("l4", "   ".join(part))))
        beats.append(B("The last clue: the %s digit is %d more than the %s digit. %d plus %d is %d." % (PLACE[i], k, PLACE[j], dig[j], k, dig[i]),
                       W("l5", "%d + %d = %d" % (dig[j], k, dig[i]))))
    beats.append(B("Every seat is filled. Read the seats from left to right: the number is %s." % ind(num), LB("l6", "   ".join(s)),
                   ANS("l7", ind(num)), CIRC("l7", ind(num)), FIG("f1", {"kind": "placeChart", "number": s})) if extra else
                 B("Now the other clues: %s. Read the seats from left to right: the number is %s." % (says, ind(num)), LB("l6", "   ".join(s)),
                   ANS("l7", ind(num)), CIRC("l7", ind(num)), FIG("f1", {"kind": "placeChart", "number": s})))
    beats.append(B("Careful: the clues were not given in order. Always match each digit to its own seat."))
    beats.append(B("Check with the clues: every digit sits in the seat its clue names. Every clue fits."))
    return Q("clue_number", diff, text, ind(num), wrong, "Yes! Every digit sits in the seat its clue names: %s." % ind(num), hints, steps, beats)


# ── pv_in_greatest ──────────────────────────────────────────────────────────

def pv_in_greatest(nums, d, want, diff):
    assert len(set(len(str(x)) for x in nums)) == 1
    pickn = max(nums) if want == "greatest" else min(nums)
    assert pickn == sorted(nums)[-1 if want == "greatest" else 0]
    assert str(pickn).count(str(d)) == 1 and all(str(x).count(str(d)) == 1 for x in nums)
    i = where(pickn, d)
    ans = pv(pickn, i)
    assert ans == pv2(pickn, i)
    key = "pg%s%d" % (nums, d)
    lst = ", ".join(ind(x) for x in nums)
    text = "What is the place value of %d in the %s of these numbers: %s?" % (d, want, lst)
    other = max(nums) if want == "smallest" else min(nums)
    oi = where(other, d)
    runner = sorted(nums)[-2 if want == "greatest" else 1]
    def pv_sum(x):
        return "%d × %s" % (d, seat_times(where(x, d)))

    cands = [islip(pv_sum(other), "That is the place value of %d in %s, the %s number: {sum}." % (d, ind(other), "smallest" if want == "greatest" else "greatest")),
             islip(pv_sum(runner), "That is its place value in %s: {sum}. Check which number is the %s again." % (ind(runner), want)),
             (str(d), "%d is the face value. The place value depends on the seat." % d),
             islip("%d × %s" % (d, ind(10 ** (i + 1))), "This counts the %d one seat too high: {sum}. In %s the %d is in the %s place." % (d, ind(pickn), d, PLACE[i]))]
    for x in nums:
        if x not in (pickn, other, runner):
            cands.append(islip(pv_sum(x), "That is its place value in %s, which is not the %s number: {sum}." % (ind(x), want)))
    wrong = distinct(ind(ans), cands)
    hints = ["First find the %s number: compare the digits from the left." % want,
             "Then find the seat of %d in that number and multiply." % d,
             similar([ans], "A similar one: the greatest of 3,416, 3,641 and 3,164 is 3,641, and its 4 is worth 40.",
                     "A similar one: the greatest of 5,217, 5,721 and 5,172 is 5,721, and its 2 is worth 20.")]
    steps = [("All the numbers have %d digits; compare them from the left. The %s is %s." % (len(str(pickn)), want, ind(pickn)), ""),
             ("In %s the %d is in the %s place." % (ind(pickn), d, PLACE[i]), ""),
             ("Place value = %d × %s = %s." % (d, seat_times(i), ind(ans)), "")]
    firsts = [int(str(x)[0]) for x in nums]
    top = max(firsts) if want == "greatest" else min(firsts)
    tied = [x for x in nums if int(str(x)[0]) == top]
    beats = [
        B("Two jobs here. First find the %s of these numbers. Then find the place value of the %d in it." % (want, d),
          GIVEN("l1", "%s of %s" % (want.capitalize(), lst)), LB("l2", "Place value of its %d = ?" % d)),
        B("All of them have %d digits, so compare the first digits. The %s first digit is %d." % (len(str(pickn)), "biggest" if want == "greatest" else "smallest", top),
          *[UL("l1", ind(x)) for x in tied]),
    ]
    if len(tied) > 1:
        rivals = [x for x in tied if x != pickn][:2]
        beats.append(ASK(key, "Which of these is the %s?" % want,
                         ind(pickn), [ind(x) for x in rivals],
                         "They start the same, so look at the next digit, and the next, until one is different."))
    else:
        beats.append(ASK(key, "So which number is the %s?" % want, ind(pickn), [ind(x) for x in nums if x != pickn][:2],
                         "Only %s starts with %d, so it is the %s." % (ind(pickn), top, want)))
    beats.append(B("So %s is the %s." % (ind(pickn), want), W("l3", "%s %s %s" % (ind(pickn), ">" if want == "greatest" else "<", ind(runner))),
                   chart(pickn, "Where does the %d sit?" % d, i)))
    beats.append(B("Now find its %d. It is in the %s place. So its place value is %d times %s, which is %s." % (d, PLACE[i], d, seat_times(i), ind(ans)),
                   W("l4", "%d × %s = %s" % (d, seat_times(i), ind(ans))), ANS("l5", ind(ans)), CIRC("l5", ind(ans))))
    beats.append(B("Careful: the %d sits in a different seat in %s. That is why we choose the number first." % (d, ind(other))))
    beats.append(B("So: first choose the number, then find the seat, then multiply."))
    return Q("pv_in_greatest", diff, text, ind(ans), wrong, "Yes! The %s is %s and its %d is worth %s." % (want, ind(pickn), d, ind(ans)), hints, steps, beats)


# ── number_name ─────────────────────────────────────────────────────────────

ONES = ["", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen",
        "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"]
TENS = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"]


def two(n):
    if n < 20:
        return ONES[n]
    return TENS[n // 10] + ("-" + ONES[n % 10] if n % 10 else "")


def three(n):
    h, r = divmod(n, 100)
    out = []
    if h:
        out.append(ONES[h] + " hundred")
    if r:
        out.append(two(r))
    return " ".join(out)


def indian_name(n):
    l, r = divmod(n, 100000)
    t, u = divmod(r, 1000)
    parts = []
    if l:
        parts.append(two(l) + " lakh")
    if t:
        parts.append(two(t) + " thousand")
    if u:
        parts.append(three(u))
    return " ".join(parts)


def number_name(n, diff):
    name = indian_name(n)
    l, r = divmod(n, 100000)
    t, u = divmod(r, 1000)
    assert l * 100000 + t * 1000 + u == n and l > 0
    key = "nn%d" % n
    cap = name[0].upper() + name[1:]
    text = "Write in figures: %s." % cap
    # Slips: the thousands written without its place-holding zero, or the ones without theirs.
    cands = []
    if t < 10:
        short = str(l) + str(t) + "%03d" % u
        cands.append(islip(expand(short), "That leaves out the 0 that holds the ten-thousands place, so it reads {sum}, with only %d digits. %s lakh needs %d digits." % (
            len(short), two(l).capitalize(), len(str(n)))))
    if u < 100:
        cands.append(islip(expand(str(l) + "%02d" % t + str(u)), "The last part, %s, needs 3 seats: %03d. Written as just %d, the number reads {sum}." % (three(u), u, u)))
    assert u > 0
    cands.append(islip("%s + %d × 10,000 + %d" % (ind(l * 100000), t, u), "That writes the thousands one place too high, as ten-thousands: {sum}."))
    cands.append(islip("%d × 10,000 + %s + %d" % (l, ind(t * 1000), u), "That takes a lakh as 10,000: {sum}. A lakh is 1,00,000."))
    wrong = distinct(ind(n), cands)
    hints = ["Split the name into lakhs, thousands and the rest.",
             "1 lakh = 1,00,000 and 1 thousand = 1,000. Put a 0 in every empty place.",
             similar([n], "A similar one: three lakh four thousand twenty = 3,00,000 + 4,000 + 20 = 3,04,020.",
                     "A similar one: two lakh five thousand thirty = 2,00,000 + 5,000 + 30 = 2,05,030.")]
    steps = [("%s = %s." % (two(l).capitalize() + " lakh", ind(l * 100000)), ""),
             ("%s thousand = %s and %s = %s." % (two(t).capitalize(), ind(t * 1000), three(u), ind(u)), ""),
             ("%s + %s + %s = %s." % (ind(l * 100000), ind(t * 1000), ind(u), ind(n)), "")]
    beats = [
        B("We need to write this number name in figures. Let us take it one piece at a time.", GIVEN("l1", "%s = ?" % cap)),
        B("%s lakh is %s." % (two(l).capitalize(), ind(l * 100000)), LB("l2", "%s lakh = %s" % (two(l), ind(l * 100000)))),
        B("%s thousand is %s. And %s is %s." % (two(t).capitalize(), ind(t * 1000), three(u), ind(u)),
          LB("l3", "%s thousand = %s" % (two(t), ind(t * 1000))), LB("l4", "%s = %s" % (three(u), ind(u)))),
        B("Now add the three pieces together.", W("l5", "%s + %s + %s = %s" % (ind(l * 100000), ind(t * 1000), ind(u), ind(n)))),
    ]
    if t < 10:
        beats.append(ASK(key, "Look at the thousands. They have 2 seats, but there are only %d thousands. What goes in those 2 seats?" % t,
                         "0 and then %d" % t, ["%d and then 0" % t, "%d and then %d" % (t, t) if t != 0 else "1 and then 1"],
                         "The thousands digit goes in the thousands seat. The ten-thousands seat is empty, so it gets a 0 to hold the place."))
    else:
        beats.append(ASK(key, "Look at the last group, %s. It needs 3 seats. How many digits does %d have?" % (three(u), u), len(str(u)), [3, len(str(u)) + 1] if len(str(u)) != 2 else [3, 1],
                         "Count the digits of %d. If there are fewer than 3, zeros hold the empty seats." % u))
    beats.append(B("So the number is %s. Without the commas, that is %d." % (ind(n), n), ANS("l6", ind(n)), CIRC("l6", ind(n))))
    beats.append(B("Check: it has %d digits, just as a lakh number should." % len(str(n))))
    return Q("number_name", diff, text, ind(n), wrong, "Yes! %s." % ind(n), hints, steps, beats)


def items():
    out = []
    for n, a, b, d in [(836421, 3, 2, "Easy"), (579034, 7, 3, "Medium"), (418296, 8, 9, "Hard"),
                       (61753, 1, 5, "Easy"), (945208, 4, 8, "Hard"), (372619, 7, 1, "Medium")]:
        out.append(pv_difference(n, a, b, d))
    for n, dd, mode, d2, d in [(38472, 8, "diff", None, "Easy"), (605193, 5, "diff", None, "Medium"), (74916, 4, "diff", None, "Easy"),
                               (52864, 5, "prod", 6, "Medium"), (9317, 9, "prod", 3, "Medium"), (486025, 8, "prod", 2, "Hard")]:
        out.append(pv_face(n, dd, mode, d2, d))
    for n, a, b, d in [(604731, 0, 3, "Hard"), (47285, 7, 8, "Medium"), (83176, 3, 7, "Medium"),
                       (592614, 9, 1, "Hard"), (71436, 1, 6, "Medium"), (308529, 8, 2, "Hard")]:
        out.append(swap_difference(n, a, b, d))
    for n, a, b, d in [(53835, (5, 1), (5, 2), "Medium"), (727814, (7, 1), (7, 2), "Medium"), (64294, (4, 1), (4, 2), "Medium"),
                       (36815, (6, 1), (5, 1), "Hard"), (490827, (9, 1), (2, 1), "Medium"), (18452, (8, 1), (5, 1), "Hard")]:
        out.append(pv_times(n, a, b, d))
    for ds, want, rule, d in [([6, 1, 8, 3, 4], "greatest", "even", "Medium"), ([7, 2, 5, 0, 9], "greatest", "odd", "Hard"),
                              ([4, 0, 7, 3, 1], "smallest", "even", "Hard"), ([8, 0, 5, 2, 6], "smallest", None, "Easy"),
                              ([3, 9, 0, 5, 6], "smallest", ("fixed", 6, 3), "Hard"), ([5, 1, 7, 2, 8, 4], "greatest", ("fixed", 2, 4), "Hard")]:
        out.append(digits_extreme(ds, want, rule, d))
    for ds, op, d in [([7, 0, 4, 9], "−", "Medium"), ([6, 0, 3, 8, 1], "−", "Hard"), ([2, 9, 5, 7], "−", "Easy"),
                      ([4, 0, 8, 2, 6], "+", "Hard"), ([3, 5, 0, 1], "−", "Medium"), ([9, 4, 0, 6, 5], "−", "Hard")]:
        out.append(greatest_smallest(ds, op, d))
    for num, order, d, extra in [(84307, [2, 4, 1, 0, 3], "Medium", None), (62958, [1, 3, 4, 0, 2], "Medium", None),
                                 (730462, [3, 5, 0, 2, 4, 1], "Hard", None), (59183, [0, 4, 2, 3, 1], "Hard", (1, 0, 5)),
                                 (41796, [3, 0, 4, 2, 1], "Hard", (1, 0, 3))]:
        out.append(clue_number(num, order, d, extra))
    for nums, dd, want, d in [([48153, 48531, 45813, 41538], 5, "greatest", "Medium"), ([73624, 73462, 76342, 72346], 6, "smallest", "Hard"),
                              ([29075, 29750, 27905, 20579], 7, "greatest", "Medium"), ([615432, 651342, 653142, 613524], 3, "greatest", "Hard"),
                              ([84219, 82914, 84912, 89124], 2, "smallest", "Medium")]:
        out.append(pv_in_greatest(nums, dd, want, d))
    for n, d in [(604050, "Medium"), (908070, "Medium"), (1207009, "Hard"), (350016, "Medium")]:
        out.append(number_name(n, d))
    return out
