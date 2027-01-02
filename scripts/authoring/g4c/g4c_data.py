"""Grade 4 Data Handling (gr4_data): a few simple read-a-table questions (the Grade 4 papers rarely
ask data handling, so this pass adds only 12). Every number is written in the question itself:
no figure-only numbers. Each template computes its answer two ways (see g4c_lib.item).
"""
from fractions import Fraction as F

from g4c_lib import (ANS, ASK, B, Bad, FIG, G, MARK, W, ask_order, generate, item, pick, slip_v)

NODE = "gr4_data"
DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]
SHORT = {"Monday": "Mon", "Tuesday": "Tue", "Wednesday": "Wed", "Thursday": "Thu", "Friday": "Fri", "Saturday": "Sat"}
THINGS = [("books borrowed from the school library", "books"), ("glasses of lemonade sold at a stall", "glasses"),
          ("children who came to the chess club", "children"), ("kilograms of tomatoes sold by a shopkeeper", "kilograms")]


def table_text(days, vals):
    return ", ".join("%s %d" % (d, v) for d, v in zip(days, vals))


def add_chain(vals, prefix):
    ops, total = [], vals[0]
    for k, v in enumerate(vals[1:]):
        ops.append(W("%s%d" % (prefix, k), "%d + %d = %d" % (total, v, total + v)))
        total += v
    return ops, total


def slips_from(ans, cands, unit=""):
    """Three distractors from (value, note) candidates, skipping the answer and repeats. Each
    candidate is slip_v(made, note) (a named slip whose note writes its sum), or (value, note)
    with the value in the question and named in the note, or a "Check it" note for that value."""
    out = []
    for v, note in cands:
        t = ("%d %s" % (v, unit)).strip()
        if v == ans or v <= 0 or t in [o[0] for o in out]:
            continue
        out.append((t, note))
        if len(out) == 3:
            return out
    raise Bad("not enough distractors")


def table_q(r, i):
    mode = ["total", "diff", "part", "mean", "missing", "key"][i % 6]
    what, unit = THINGS[(i // 2) % len(THINGS)] if mode != "key" else THINGS[0]
    n = 5 if mode != "part" else 6
    days = DAYS[:n]
    vals = [r.randint(12, 48) for _ in days]
    if len(set(vals)) != n:
        raise Bad("repeat")
    tt = table_text(days, vals)
    if mode == "total":
        ans = sum(vals)
        check = 0
        for v in vals:
            check += v
        text = "The table shows the %s in one week: %s. How many %s in all?" % (what, tt, unit)
        first4 = " + ".join(str(v) for v in vals[:-1])
        slips = slips_from(ans, [slip_v(first4, "That leaves out %s: {sum}. Add every day in the table." % days[-1]),
                                 (ans + 10, "Check it: %d − %d = %d, but the other days make %s = %d. Add one day at a time." % (
                                     ans + 10, vals[-1], ans + 10 - vals[-1], first4, ans - vals[-1])),
                                 slip_v("%d × %d" % (max(vals), n), "That uses the biggest day for every day: {sum}. Add the real numbers.")], unit)
        ops, tot = add_chain(vals, "s")
        beats = [B("The table shows the %s on each day. We want the total for the week." % what, G("q", "%s: how many in all?" % ", ".join("%s %d" % (SHORT[d], v) for d, v in zip(days, vals)))),
                 B("In all means add every day. Which days do we add?", ask=ASK(*ask_order("tq%d" % i, "all %d days" % n, ["only the biggest day", "the first and the last"]),
                                                                                 "The total for the week needs every day in the table.")),
                 B("Add them one at a time.", *ops),
                 B("The total is %d %s." % (ans, unit), ANS("a", "Total = %d %s" % (ans, unit)), MARK("a", "%d" % ans)),
                 B("Check by adding in a different order, from the last day back. You get %d again." % ans),
                 B("For a total, add every row of the table, one at a time.")]
        steps = [("Add every day.", " + ".join(str(v) for v in vals) + " = %d" % ans), ("The total is %d %s." % (ans, unit), None)]
        qtype, diff = "table_total", "Easy"
    elif mode == "diff":
        hi, lo = max(vals), min(vals)
        ans = hi - lo
        check = next(k for k in range(0, 100) if lo + k == hi)
        dh, dl = days[vals.index(hi)], days[vals.index(lo)]
        text = "The table shows the %s in one week: %s. How many more were there on the busiest day than on the quietest day?" % (what, tt)
        slips = slips_from(ans, [slip_v("%d + %d" % (hi, lo), "That adds the two days: {sum}. How many more means subtract."),
                                 (hi, "%d is the busiest day itself. Subtract the quietest day from it." % hi),
                                 slip_v("%d − %d" % (hi, sorted(vals)[1]), "That uses the second quietest day: {sum}. The quietest day is %s with %d." % (dl, lo)),
                                 slip_v("%d − %d" % (sorted(vals)[-2], lo), "That uses the second busiest day: {sum}. The busiest day is %s with %d." % (dh, hi))], unit)
        beats = [B("The table shows the %s. How many more on the busiest day than on the quietest day?" % what,
                   G("q", "%s" % ", ".join("%s %d" % (SHORT[d], v) for d, v in zip(days, vals))), G("q2", "Busiest − quietest = ?")),
                 B("Which is the busiest day?", ask=ASK(*ask_order("td%d" % i, "%s, %d" % (dh, hi), ["%s, %d" % next((d, v) for d, v in zip(days, vals) if d not in (dh, dl)), "%s, %d" % (dl, lo)]),
                                                        "Look for the biggest number in the table: %d." % hi)),
                 B("%s with %d is the busiest. The smallest number is %d, on %s, so that is the quietest." % (dh, hi, lo, dl), MARK("q", "%s %d" % (SHORT[dh], hi)), MARK("q", "%s %d" % (SHORT[dl], lo), "box")),
                 B("How many more means subtract: %d minus %d is %d." % (hi, lo, ans), W("l1", "%d − %d = %d" % (hi, lo, ans))),
                 B("So there were %d more on the busiest day." % ans, ANS("a", "%d more" % ans), MARK("a", "%d" % ans)),
                 B("Check: %d plus %d makes %d." % (lo, ans, hi), W("c", "%d + %d = %d" % (lo, ans, hi))),
                 B("Find the biggest and the smallest first, then subtract to see how many more.")]
        steps = [("Busiest day: %s, %d. Quietest day: %s, %d." % (dh, hi, dl, lo), None), ("Subtract.", "%d − %d = %d" % (hi, lo, ans))]
        qtype, diff = "table_diff", "Easy"
    elif mode == "part":
        part = vals[-2:]
        ans = sum(part)
        check = sum(vals) - sum(vals[:-2])
        text = "The table shows the %s over six days: %s. How many were there on Friday and Saturday together?" % (what, tt)
        slips = slips_from(ans, [slip_v(" + ".join(str(v) for v in vals), "That adds all six days: {sum}. Only Friday and Saturday are wanted."),
                                 slip_v("%d − %d" % (max(part), min(part)), "That subtracts: {sum}. Together means add."),
                                 slip_v("%d + %d" % (vals[0], vals[1]), "That adds Monday and Tuesday: {sum}. Read the days carefully."),
                                 (ans + 10, "Check it: %d − %d = %d, not %d." % (ans + 10, part[1], ans + 10 - part[1], part[0]))], unit)
        beats = [B("The table shows the %s for six days. We want Friday and Saturday together." % what,
                   G("q", "%s" % ", ".join("%s %d" % (SHORT[d], v) for d, v in zip(days, vals))), G("q2", "Fri + Sat = ?")),
                 B("Find the two days in the table.", MARK("q", "Fri %d" % part[0]), MARK("q", "Sat %d" % part[1])),
                 B("Together means add, or take away?", ask=ASK(*ask_order("tp%d" % i, "add", ["take away"]), "Together means putting the two amounts into one, so we add.")),
                 B("%d plus %d is %d." % (part[0], part[1], ans), W("l1", "%d + %d = %d" % (part[0], part[1], ans))),
                 B("So there were %d on Friday and Saturday together." % ans, ANS("a", "%d %s" % (ans, unit)), MARK("a", "%d" % ans)),
                 B("Read the question for the days it wants, and use only those rows.")]
        steps = [("Friday and Saturday.", "%d + %d = %d" % (part[0], part[1], ans)), ("Together: %d %s." % (ans, unit), None)]
        qtype, diff = "table_part", "Easy"
    elif mode == "mean":
        if sum(vals) % n:
            raise Bad("not whole")
        tot = sum(vals)
        ans = tot // n
        check = F(tot, n)
        text = "The table shows the %s on five days: %s. What is the average number per day?" % (what, tt)
        cands = [slip_v(" + ".join(str(v) for v in vals), "That is the total: {sum}. The average shares it equally among the %d days." % n)]
        if (max(vals) + min(vals)) % 2 == 0:
            cands.append(slip_v("(%d + %d) ÷ 2" % (max(vals), min(vals)), "That is halfway between the biggest and the smallest: {sum}. The average uses every day."))
        if tot % 4 == 0:
            cands.append(slip_v("%d ÷ 4" % tot, "That divides the total by 4: {sum}. There are 5 days, so divide by 5."))
        cands += [(v, "Check it: %d × 5 = %d, not %d. Add all five days, then divide by 5." % (v, 5 * v, tot)) for v in (ans + 5, ans - 5)]
        slips = slips_from(ans, cands, unit)
        ops, t2 = add_chain(vals, "s")
        lst = ", ".join(str(v) for v in vals)
        beats = [B("What is the average of %s?" % lst.replace(", %d" % vals[-1], " and %d" % vals[-1]),
                   G("q", "Mean of %s = ?" % lst),
                   FIG("f1", {"kind": "barChart", "bars": [{"label": SHORT[d], "value": v} for d, v in zip(days, vals)], "note": "Average = ?"})),
                 B("Mean is another word for average, the fair share. Add all the numbers, then divide by how many there are.", W("r", "Mean = total ÷ how many numbers", label=True)),
                 B("Add them one at a time. The total is %d." % tot, *ops),
                 B("The total is %d. What do we divide it by?" % tot, ask=ASK(*ask_order("tm%d" % i, "5, how many numbers there are", ["%d, the biggest number" % max(vals), "2"]),
                                                                           "Count the numbers: there are 5 of them. The fair share divides the total by 5.")),
                 B("%d divided by 5 is %d." % (tot, ans), W("e", "%d ÷ 5 = %d" % (tot, ans))),
                 B("The mean is %d." % ans, ANS("fa", "Mean = %d" % ans), MARK("fa", "%d" % ans)),
                 B("For any mean: add everything up, then divide by how many numbers there are.")]
        steps = [("Add all five days.", " + ".join(str(v) for v in vals) + " = %d" % tot), ("Divide by 5.", "%d ÷ 5 = %d" % (tot, ans))]
        qtype, diff = "table_mean", "Medium"
    elif mode == "missing":
        tot = sum(vals)
        miss = r.randrange(n)
        ans = vals[miss]
        known = [v for k, v in enumerate(vals) if k != miss]
        check = tot - sum(known)
        shown = ", ".join("%s %s" % (d, "?" if k == miss else str(v)) for k, (d, v) in enumerate(zip(days, vals)))
        text = "The table shows the %s in one week: %s. The total for the week is %d. How many were there on %s?" % (what, shown, tot, days[miss])
        s_known = sum(known)
        slips = slips_from(ans, [slip_v(" + ".join(str(v) for v in known), "That is the other four days added: {sum}. Take it away from the total, %d." % tot),
                                 (tot, "%d is the total for the whole week." % tot)]
                           + [(v, "Check it: %d + %d = %d, not %d." % (s_known, v, s_known + v, tot)) for v in (ans + 10, ans - 10)], unit)
        ops, t2 = add_chain(known, "s")
        beats = [B("The table shows the %s, but one day is missing. The total for the week is %d." % (what, tot),
                   G("q", "%s" % ", ".join("%s %s" % (SHORT[d], "?" if k == miss else str(v)) for k, (d, v) in enumerate(zip(days, vals)))), G("q2", "Total %d. %s = ?" % (tot, SHORT[days[miss]]))),
                 B("First add the four days we know. Together they make %d." % s_known, *ops),
                 B("Is %d the answer?" % s_known, ask=ASK(*ask_order("ts%d" % i, "No, take it away from %d" % tot, ["Yes"]), "%d is the four known days. The missing day is what is left of the total." % s_known)),
                 B("%d minus %d is %d." % (tot, s_known, ans), W("l1", "%d − %d = %d" % (tot, s_known, ans))),
                 B("So there were %d on %s." % (ans, days[miss]), ANS("a", "%s: %d" % (days[miss], ans)), MARK("a", "%d" % ans)),
                 B("Check: %d plus %d makes %d, the total." % (s_known, ans, tot), W("c", "%d + %d = %d" % (s_known, ans, tot))),
                 B("When one row is missing, add the others and take them away from the total.")]
        steps = [("Add the four known days.", " + ".join(str(v) for v in known) + " = %d" % s_known), ("Take it from the total.", "%d − %d = %d" % (tot, s_known, ans))]
        qtype, diff = "table_missing", "Medium"
    else:
        key = r.choice([2, 4, 5, 10])
        pics = [r.randint(2, 9) for _ in range(4)]
        if len(set(pics)) != 4:
            raise Bad("repeat")
        d4 = days[:4]
        ans = key * sum(pics)
        check = sum(key * p for p in pics)
        text = ("In a pictograph about books borrowed from a library, one picture of a book stands for %d books. It shows %s. How many books were borrowed on these four days?"
                % (key, ", ".join("%d pictures for %s" % (p, d) for p, d in zip(pics, d4))))
        tp0 = sum(pics)
        slips = slips_from(ans, [slip_v(" + ".join(str(p) for p in pics), "That is the number of pictures: {sum}. Each picture stands for %d books." % key),
                                 slip_v("%d × %d" % (key, max(pics)), "That is only the busiest day: {sum}. Add all four days."),
                                 slip_v("%d × %d" % (key, tp0 + 1), "That counts one picture too many: {sum}. There are %d pictures." % tp0),
                                 slip_v("%d × %d" % (key, tp0 - 1), "That counts one picture too few: {sum}. There are %d pictures." % tp0)])
        ops, tp = add_chain(pics, "s")
        beats = [B("One picture stands for %d books. We want the books for all four days." % key,
                   G("q", "1 picture = %d books. Pictures: %s" % (key, ", ".join(str(p) for p in pics))), G("q2", "Books in all = ?")),
                 B("First count all the pictures. Together there are %d." % tp, *ops),
                 B("Is %d the number of books?" % tp, ask=ASK(*ask_order("tk%d" % i, "No, each picture is %d books" % key, ["Yes"]), "Each picture stands for %d books, so multiply the pictures by %d." % (key, key))),
                 B("%d pictures, each %d books. %d times %d is %d." % (tp, key, tp, key, ans), W("l1", "%d × %d = %d" % (tp, key, ans))),
                 B("So %d books were borrowed." % ans, ANS("a", "%d books" % ans), MARK("a", "%d" % ans)),
                 B("In a pictograph, always read the key first. Count pictures, then multiply by the key.")]
        steps = [("Count the pictures.", " + ".join(str(p) for p in pics) + " = %d" % tp), ("Each picture is %d books." % key, "%d × %d = %d" % (tp, key, ans))]
        qtype, diff = "table_key", "Medium"
    ans_txt = ("%d %s" % (ans, unit)).strip() if mode not in ("key",) else str(ans)
    if mode == "key":
        slips = [(s[0], s[1]) for s in slips]
    return item(qtype, diff, text, ans_txt, F(ans), F(check), "Yes! That is %s." % ans_txt, slips,
                ["Read the numbers in the question carefully, one row at a time.", "Decide whether to add, subtract or share, then work one step at a time.",
                 "A similar one: Monday 10, Tuesday 14, Wednesday 12 make 36 in all, and 36 ÷ 3 = 12 a day."],
                steps, beats, board="bar" if mode == "mean" else None)


def build():
    return generate("table_q", 12, table_q, NODE)
