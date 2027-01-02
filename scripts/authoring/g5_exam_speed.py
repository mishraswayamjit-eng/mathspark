"""Grade 5 Time, Distance & Speed: exam-level Medium and Hard questions, computed here.

Each type function draws clean numbers, computes the answer exactly, builds the wrong
choices from named slips, re-derives the answer a second way and asserts both agree.
See examlib.py for what is checked after. Modelled on the kinds of question the IPM
Grade 5 paper asks (unit changes, trains, clock journeys, return trips, relative speed,
average speed), never on their wording or numbers.
"""
from fractions import Fraction as F

from examlib import (ASK, B, FIG, MARK, NOTE, W, cap, clock, hm, item, ms, n, need, person, retry_unless)

NODE = "gr5_speed"

VEHICLES = ["car", "bus", "scooter", "motorcycle", "truck", "van", "jeep"]


def kmh_to_ms(v):
    return F(v) * 5 / 18


def a_an(word):
    return ("an " if word[0] in "aeiou" else "a ") + word


def sec(x):
    return "%s second%s" % (n(x), "" if x == 1 else "s")


def hrs(x):
    return "%s hour%s" % (n(x), "" if x == 1 else "s")


# ── Medium ───────────────────────────────────────────────────────────────────

def m_kmh_to_ms(rng, k):
    v = rng.choice([36, 54, 72, 90, 108, 126, 144])
    x = kmh_to_ms(v)
    need(x == F(v * 1000, 3600), "km/hr to m/s two ways")
    veh = rng.choice(VEHICLES + ["train"])
    tpl = "ab"[k % 2]
    if tpl == "a":
        q = "%s is moving at %d km/hr. What is its speed in m/s?" % (cap(a_an(veh)), v)
        unit, last = " m/s", "So its speed is %s m/s." % n(x)
    else:
        q = "%s runs at a steady %d km/hr. How many metres does it cover in one second?" % (cap(a_an(veh)), v)
        unit, last = " m", "So it covers %s metres every second." % n(x)
    wrong = [
        (n(F(v) * 18 / 5) + unit, "This multiplies by 18 and divides by 5, which turns m/s into km/hr. Going from km/hr to m/s, multiply by 5 and divide by 18."),
        (n(F(v * 1000, 60)) + unit, "This is how far it goes in one minute. A minute has sixty seconds, so share it out once more."),
        (n(F(v, 18)) + unit, "This divides by 18 but forgets to multiply by 5."),
        (n(F(v) * 5) + unit, "This multiplies by 5 but forgets to divide by 18."),
    ]
    v2 = rng.choice([u for u in [36, 54, 72, 90] if u != v])
    hints = [
        "Change kilometres into metres and hours into seconds: 1 km is 1000 metres and 1 hour is 3600 seconds.",
        "In one hour the %s goes %d × 1000 = %d metres. Share these metres equally over the 3600 seconds of the hour." % (veh, v, v * 1000),
        "A similar one: at %d km/hr a cyclist goes %d metres in 3600 seconds, which is %d ÷ 3600 = %s metres each second." % (v2, v2 * 1000, v2 * 1000, n(kmh_to_ms(v2))),
    ]
    steps = [
        "In one hour the %s covers %d km, which is %d × 1000 = %d metres." % (veh, v, v, v * 1000),
        "One hour is 60 × 60 = 3600 seconds.",
        "In one second it covers %d ÷ 3600 = %s metres." % (v * 1000, n(x)),
        last,
    ]
    beats = [
        B("A %s moves at %d kilometres per hour. We want the same speed in metres per second." % (veh, v),
          W("q1", "%d km/hr = ? m/s" % v, "given", True)),
        B("Kilometres per hour tells us how far it goes in one whole hour. Let's follow it for one hour, in metres. How many metres is %d kilometres?" % v,
          W("f", "1 km = 1000 m", label=True),
          ask=ASK(["%d metres" % (v * 1000), "%d metres" % (v * 100), "%d metres" % v], 0,
                  "Kilo means a thousand, so 1 kilometre is 1000 metres. %d kilometres is %d lots of 1000." % (v, v), rot=k)),
        B("%d times 1000 is %d. So in one hour it goes %d metres." % (v, v * 1000, v * 1000),
          W("c1", "%d × 1000 = %d" % (v, v * 1000))),
        B("One hour is 60 minutes of 60 seconds each. 60 times 60 is 3600 seconds.",
          W("c2", "60 × 60 = 3600"), W("c3", "1 hour = 3600 seconds", label=True)),
        B("So %d metres are spread over 3600 seconds. Which sum gives the metres in one second?" % (v * 1000),
          ask=ASK(["%d ÷ 3600" % (v * 1000), "%d × 3600" % (v * 1000), "%d ÷ 60" % (v * 1000)], 0,
                  "The metres are spread evenly over all 3600 seconds of the hour. One second's share is the total divided by 3600.", rot=k + 1)),
    ]
    if tpl == "a":
        beats += [
            B("%d divided by 3600 is %s. So the %s goes %s metres every second." % (v * 1000, n(x), veh, n(x)),
              W("c4", "%d ÷ 3600 = %s" % (v * 1000, n(x))), W("ans", "%d km/hr = %s m/s" % (v, n(x)), "answer", True),
              MARK("ans", "%s m/s" % n(x))),
        ]
    else:
        # Metres in one second: the speed in m/s first, then what it means (Living Maths hands back here).
        beats += [
            B("%d divided by 3600 is %s. So its speed is %s metres per second." % (v * 1000, n(x), n(x)),
              W("c4", "%d ÷ 3600 = %s" % (v * 1000, n(x)))),
            B("Metres per second means the metres it covers in each second. So the %s covers %s metres in one second." % (veh, n(x)),
              W("ans", "Distance in 1 second = %s m" % n(x), "answer", True), MARK("ans", "%s m" % n(x))),
        ]
    beats += [
        B("A quick check: every 18 kilometres per hour is 5 metres per second. %d is %d lots of 18, and %d lots of 5 is %s." % (v, v // 18, v // 18, n(x)),
          W("k1", "%d ÷ 18 = %d" % (v, v // 18)), W("k2", "%d × 5 = %s" % (v // 18, n(x)))),
        B("So to change kilometres per hour into metres per second, find the metres in one hour, then share them over 3600 seconds."),
    ]
    return tpl, item(q=q, ans=n(x) + unit, ans_note="Yes! %d × 1000 metres shared over 3600 seconds gives %s metres each second." % (v, n(x)),
                     wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=("kmh", v, tpl))


MOVERS = [("cyclist", [5, 10]), ("racing car", [40, 45, 50]), ("train", [15, 20, 25, 30]), ("cheetah", [25, 30]),
          ("pigeon", [15, 20]), ("motorcycle", [15, 20, 25]), ("aeroplane", [150, 200, 250])]


def m_ms_to_kmh(rng, k):
    thing, xs = rng.choice(MOVERS)
    x = rng.choice(xs)
    v = F(x) * 18 / 5
    need(v == F(x * 3600, 1000), "m/s to km/hr two ways")
    tpl = "ab"[k % 2]
    if tpl == "a":
        q = "%s moves at %d m/s. What is its speed in km/hr?" % (cap(a_an(thing)), x)
        unit, last = " km/hr", "So the speed is %s km/hr." % n(v)
    else:
        q = "%s covers %d metres every second. At this speed, how many kilometres will it cover in one hour?" % (cap(a_an(thing)), x)
        unit, last = " km", "So it covers %s km in one hour." % n(v)
    wrong = [
        (n(F(x) * 36) + unit, "This divides by 100 instead of 1000 when changing metres into kilometres."),
        (n(F(x) * 18) + unit, "This multiplies by 18 but forgets to divide by 5."),
        (n(F(x) * 60) + unit, "This is the metres covered in one minute, not the kilometres covered in one hour."),
        (n(F(x) * 3600) + unit, "This is the metres covered in one hour. Change the metres into kilometres."),
    ]
    x2 = rng.choice([u for u in [10, 20, 30] if u != x])
    hints = [
        "Follow it for one whole hour. One hour is 3600 seconds, and 1000 metres make 1 km.",
        "In one hour it goes %d × 3600 metres. Then change those metres into kilometres." % x,
        "A similar one: at %d m/s a bus goes %d × 3600 = %d metres in an hour, and %d ÷ 1000 = %s km. So %d m/s is %s km/hr." % (
            x2, x2, x2 * 3600, x2 * 3600, n(F(x2 * 3600, 1000)), x2, n(F(x2 * 3600, 1000))),
    ]
    steps = [
        "One hour is 60 × 60 = 3600 seconds.",
        "In one hour it covers %d × 3600 = %d metres." % (x, x * 3600),
        "Change metres into kilometres: %d ÷ 1000 = %s." % (x * 3600, n(v)),
        last,
    ]
    beats = [
        B("%s moves at %d metres per second. We want that same speed in kilometres per hour." % (cap(a_an(thing)), x),
          W("q1", "%d m/s = ? km/hr" % x, "given", True)),
        B("Kilometres per hour means how many kilometres in one hour. So let's follow it for one whole hour. How many seconds are in 1 hour?",
          ask=ASK(["3600", "60", "360"], 0, "60 seconds make a minute, and 60 minutes make an hour. So 1 hour is 60 times 60 seconds, which is 3600.", rot=k)),
        B("60 seconds in a minute, 60 minutes in an hour. 60 times 60 is 3600 seconds.",
          W("c1", "60 × 60 = 3600"), W("c2", "1 hour = 3600 seconds", label=True)),
        B("Every second it goes %d metres. So in 3600 seconds it goes %d times 3600, which is %d metres." % (x, x, x * 3600),
          W("c4", "%d × 3600 = %d" % (x, x * 3600))),
        B("That is how far it goes in one hour, but in metres. To change %d metres into kilometres, what do we do?" % (x * 3600),
          W("f", "1 km = 1000 m", label=True),
          ask=ASK(["multiply by 1000", "divide by 1000", "divide by 60"], 1,
                  "It takes 1000 metres to make just 1 kilometre. A bigger unit means fewer of them, so we divide by 1000.", rot=k + 2)),
        B("%d divided by 1000 is %s. So %d metres per second is %s kilometres per hour." % (x * 3600, n(v), x, n(v)),
          W("c5", "%d ÷ 1000 = %s" % (x * 3600, n(v))), W("ans", "%d m/s = %s km/hr" % (x, n(v)), "answer", True),
          MARK("ans", "%s km/hr" % n(v))),
        B("Here is the shortcut hiding in what we did. Times 3600, then divided by 1000, is the same as times 18, divided by 5.",
          W("s1", "3600 ÷ 1000 = 18 ÷ 5")),
        B("Try the shortcut as a check. %d divided by 5 is %s, and %s times 18 is %s. Same answer." % (x, n(F(x, 5)), n(F(x, 5)), n(v)),
          W("s2", "%d ÷ 5 = %s" % (x, n(F(x, 5)))), W("s3", "%s × 18 = %s" % (n(F(x, 5)), n(v)))),
        B("So to turn metres per second into kilometres per hour, ask how far it goes in one hour, then change the metres into kilometres."),
    ]
    return tpl, item(q=q, ans=n(v) + unit, ans_note="Yes! %d × 3600 metres in an hour is %s km, so it is %s km/hr." % (x, n(v), n(v)),
                     wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=("mskm", thing, x, tpl))


def m_dist_short_time(rng, k):
    v = rng.choice([6, 9, 12, 15, 18, 24, 30, 36, 45, 48, 54, 60, 72])
    t = rng.choice([2, 3, 4, 5, 6, 8, 12, 15, 20, 25, 40, 45])
    per_min = F(v * 1000, 60)
    retry_unless(per_min.denominator == 1)
    d = per_min * t
    retry_unless(100 <= d <= 15000 and d % 10 == 0)
    need(d == F(v) * 1000 * F(t, 60), "distance two ways")
    name, he, his, him = person(rng)
    tpl = "ab"[k % 2]
    if tpl == "a":
        mover = "walks" if v <= 6 else "cycles" if v <= 18 else "drives"
        q = "%s %s at a steady %d km/hr. How many metres does %s cover in %d minutes?" % (name, mover, v, he, t)
    else:
        veh = rng.choice(VEHICLES) if v > 18 else "cyclist"
        q = "A %s travels at %d km/hr. How far, in metres, does the %s go in %d minutes?" % (veh, v, veh, t)
    wrong = [
        (n(per_min) + " m", "This is the distance for just one minute. Multiply by the number of minutes."),
        (n(F(10 * v * t)) + " m", "This divides by a hundred instead of sixty, as if an hour had a hundred minutes."),
        (n(F(v * t)) + " m", "This multiplies the speed by the minutes without changing the units first."),
        (n(F(v * 1000 * t)) + " m", "This changes kilometres into metres but forgets to change hours into minutes."),
    ]
    v2, t2 = (12, 5) if v != 12 else (6, 4)
    hints = [
        "Write the speed in metres and minutes: 1 km is 1000 metres and 1 hour is 60 minutes.",
        "%d km/hr means %d × 1000 = %d metres in 60 minutes. First find the distance for one minute." % (v, v, v * 1000),
        "A similar one: at %d km/hr you go %d metres in 60 minutes, which is %d ÷ 60 = %s metres a minute. In %d minutes that is %s × %d = %s metres." % (
            v2, v2 * 1000, v2 * 1000, n(F(v2 * 1000, 60)), t2, n(F(v2 * 1000, 60)), t2, n(F(v2 * 1000, 60) * t2)),
    ]
    steps = [
        "%d km/hr means %d × 1000 = %d metres in 60 minutes." % (v, v, v * 1000),
        "In one minute that is %d ÷ 60 = %s metres." % (v * 1000, n(per_min)),
        "In %d minutes it is %s × %d = %s metres." % (t, n(per_min), t, n(d)),
        "So the distance is %s m." % n(d),
    ]
    beats = [
        B("The speed is %d kilometres per hour. We want to know how far that goes in %d minutes, in metres." % (v, t),
          W("q1", "%d km/hr for %d minutes" % (v, t), "given", True), W("q2", "Distance = ? metres", "given", True)),
        B("The speed is in kilometres and hours, but the question is about minutes and metres. So let's rewrite the speed in metres and minutes. How many metres is %d kilometres?" % v,
          W("f", "1 km = 1000 m", label=True),
          ask=ASK(["%d metres" % (v * 1000), "%d metres" % (v * 100), "%d metres" % (v * 10)], 0,
                  "Kilo means a thousand, so 1 kilometre is 1000 metres. %d kilometres is %d times 1000." % (v, v), rot=k)),
        B("%d times 1000 is %d metres. And 1 hour is 60 minutes. So it goes %d metres in 60 minutes." % (v, v * 1000, v * 1000),
          W("c1", "%d × 1000 = %d" % (v, v * 1000)), W("c2", "1 hour = 60 minutes", label=True),
          W("c3", "%d m in 60 minutes" % (v * 1000), label=True)),
        B("Now find the distance for just 1 minute. What do we work out?",
          ask=ASK(["%d ÷ 60" % (v * 1000), "%d × 60" % (v * 1000), "%d − 60" % (v * 1000)], 0,
                  "The %d metres are spread evenly over 60 minutes. For one minute's share, we split %d into 60 equal parts." % (v * 1000, v * 1000), rot=k + 1)),
        B("%d divided by 60 is %s. So it goes %s metres every minute." % (v * 1000, n(per_min), n(per_min)),
          W("c5", "%d ÷ 60 = %s" % (v * 1000, n(per_min))), W("c6", "1 minute: %s m" % n(per_min), label=True)),
        B("%d minutes is %d lots of %s metres. That is %s metres." % (t, t, n(per_min), n(d)),
          W("c7", "%d × %s = %s" % (t, n(per_min), n(d))), W("ans", "Distance = %s metres" % n(d), "answer", True),
          MARK("ans", "%s metres" % n(d))),
        B("Check it. %d minutes at %s metres a minute, shared back out, gives %s metres in each minute again." % (t, n(per_min), n(per_min)),
          W("k1", "%s ÷ %d = %s" % (n(d), t, n(per_min)))),
        B("So when the units do not match the question, rewrite the speed in the units you need first. Then it is one small step at a time."),
    ]
    return tpl, item(q=q, ans=n(d) + " m", ans_note="Yes! %s metres a minute for %d minutes is %s metres." % (n(per_min), t, n(d)),
                     wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=("dist", v, t))


def _decimal_hour_slip(hours):
    """'0.75 hours' misread as 75 minutes, '1.25 hours' as 1 hour 25 minutes: the minutes that slip gives, or None."""
    h = F(hours)
    if h.denominator == 1:
        return None
    hundredths = h * 100
    if hundredths.denominator != 1:
        return None
    whole_h, frac = divmod(int(hundredths), 100)
    if frac >= 60:
        return None
    return whole_h * 60 + frac


def m_time_unit(rng, k):
    v = rng.choice([24, 30, 36, 40, 45, 48, 50, 60, 72, 80])
    d = rng.choice(range(6, 120))
    t = F(d * 60, v)
    retry_unless(t.denominator == 1 and 10 <= t <= 150 and t % 60 != 0 and t % 5 == 0)
    t = int(t)
    need(F(d, v) * 60 == t and F(v, 60) * t == d, "time two ways")
    tpl = "ab"[k % 2]
    name, he, his, him = person(rng)
    if tpl == "a":
        veh = rng.choice(VEHICLES)
        q = "At a speed of %d km/hr, how many minutes will a %s take to cover %d km?" % (v, veh, d)
        fmt = lambda mins: "%d minutes" % mins  # noqa: E731
    else:
        q = "%s rides a scooter at %d km/hr to a place %d km away. How long does the ride take?" % (name, v, d)
        fmt = hm
    wrong = []
    slip = _decimal_hour_slip(F(d, v))
    if slip:
        wrong.append((fmt(slip), "This reads the decimal part of the hours as minutes. An hour has sixty minutes, not a hundred."))
    inv = F(v * 60, d)
    if inv.denominator == 1 and inv > 0:
        wrong.append((fmt(int(inv)), "This divides the speed by the distance. Time is distance divided by speed."))
    hund = F(d * 100, v)
    if hund.denominator == 1:
        wrong.append((fmt(int(hund)), "This uses a hundred minutes in an hour. An hour has sixty minutes."))
    wrong.append((fmt(2 * t), "This is the time for twice the distance, as if going there and back."))
    hints = [
        "Time is distance divided by speed. It comes out as %s an hour, so turn it into minutes." % ("less than" if t < 60 else "more than"),
        "%d km at %d km/hr takes %d ÷ %d of an hour. One hour is 60 minutes." % (d, v, d, v),
        "A similar one: 10 km at 40 km/hr takes 10 ÷ 40, a quarter of an hour, and a quarter of 60 minutes is 15 minutes.",
    ]
    p, qd = F(d, v).numerator, F(d, v).denominator
    steps = [
        "Time = distance ÷ speed = %d ÷ %d of an hour." % (d, v),
        "In minutes: %d ÷ %d × 60 = %d." % (d, v, t),
        "So the time taken is %s." % fmt(t),
    ]
    beats = [
        B("The speed is %d kilometres per hour, and the distance is %d kilometres. We want the time in minutes." % (v, d),
          W("q1", "%d km at %d km/hr" % (d, v), "given", True), W("q2", "Time = ? minutes", "given", True),
          FIG("f1", {"kind": "journey", "places": ["Start", "End"], "legs": [{"top": "%d km" % d, "bottom": "? minutes"}], "note": "%d km in every hour" % v})),
        B("%d kilometres per hour means %d kilometres in 1 hour." % (v, v),
          W("f", "%d km/hr means %d km in 1 hour" % (v, v), label=True)),
        B("Time is distance divided by speed. Which sum gives the time, in hours?",
          ask=ASK(["%d ÷ %d" % (d, v), "%d ÷ %d" % (v, d), "%d × %d" % (d, v)], 0,
                  "Each hour uses up %d kilometres of the road. So we count how many lots of %d fit into %d, and that is %d divided by %d." % (v, v, d, d, v), rot=k)),
    ]
    if qd == 1:
        raise AssertionError("whole hours excluded")
    frac = "%d/%d" % (p, qd)
    beats += [
        B("%d divided by %d is %s of an hour. The answer is wanted in minutes, and 1 hour is 60 minutes." % (d, v, "the fraction " + str(p) + " over " + str(qd)),
          W("c1", "%d ÷ %d = %s" % (d, v, frac)), W("c2", "1 hour = 60 minutes", label=True)),
        B("One part out of %d of an hour is 60 divided by %d, which is %d minutes." % (qd, qd, 60 // qd),
          W("c3", "60 ÷ %d = %d" % (qd, 60 // qd))),
    ]
    if p > 1:
        beats.append(B("We have %d of those parts. %d times %d is %d minutes." % (p, p, 60 // qd, t),
                       W("c4", "%d × %d = %d" % (p, 60 // qd, t))))
    if fmt(t) != "%d minutes" % t:
        beats.append(B("%d minutes is %s, because 60 minutes make an hour." % (t, fmt(t)),
                       W("c5", "%d minutes = %s" % (t, fmt(t)), label=True)))
    beats += [
        B("So the journey takes %s." % fmt(t),
          W("ans", "Time = %s" % fmt(t), "answer", True), MARK("ans", fmt(t))),
        B("Check it. In %d minutes at %d kilometres per hour, the distance is %d times %d, divided by 60, which is %d kilometres." % (t, v, v, t, d),
          W("k1", "%d × %d ÷ 60 = %d" % (v, t, d))),
        B("So time is distance divided by speed. When that is part of an hour, turn it into minutes using 60."),
    ]
    return tpl, item(q=q, ans=fmt(t), ans_note="Yes! %d ÷ %d of an hour is %d minutes." % (d, v, t),
                     wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=("time", v, d))


def m_train_pole(rng, k):
    v = rng.choice([36, 54, 72, 90, 108])
    s = kmh_to_ms(v)
    t = rng.choice(range(6, 41))
    L = s * t
    retry_unless(100 <= L <= 600 and L % 10 == 0)
    tpl = "ab"[k % 2]
    what = rng.choice(["a signal pole", "a man standing on the platform", "a lamp post"])
    past = "man" if "man" in what else "pole"
    if tpl == "a":
        q = "A train %s m long is running at %d km/hr. In how many seconds will it pass %s?" % (n(L), v, what)
        need(L / s == t and L * 18 / (5 * v) == t, "train time two ways")
        ans = "%d seconds" % t
        wrong = [
            ("%s seconds" % n(s), "This stops after changing the speed into m/s. Now divide the train's length by that speed."),
            ("%d seconds" % (2 * t), "This counts the train's length twice. Passing a pole, the train moves just its own length."),
        ]
        if (L / v).denominator in (1, 2, 4, 5, 10):
            wrong.append(("%s seconds" % n(L / v), "This divides by the speed in km/hr without changing it into m/s first."))
        wr = L / (F(v) * 18 / 5)
        if wr * 100 == int(wr * 100):
            wrong.append(("%s seconds" % n(wr), "This changes the speed the other way round, multiplying by 18 and dividing by 5."))
        wrong.append((sec(L * s), "This multiplies the length by the speed. Time is the length divided by the speed."))
        hints = [
            "To pass %s, the train must move forward by its own length." % what,
            "Change %d km/hr into metres per second first: multiply by 5 and divide by 18." % v,
            "A similar one: a train 200 m long at 72 km/hr moves 72 × 5 ÷ 18 = 20 m each second, so it passes a pole in 200 ÷ 20 = 10 seconds.",
        ]
        steps = [
            "To pass %s the train travels its own length, %s m." % (what, n(L)),
            "Speed in m/s = %d × 5 ÷ 18 = %s." % (v, n(s)),
            "Time = %s ÷ %s = %d." % (n(L), n(s), t),
            "So the train passes in %d seconds." % t,
        ]
        story2 = "Time to pass a man = ?" if past == "man" else "Passes a pole in ? seconds"
        beats = [
            B("A train %s metres long runs at %d kilometres per hour. How long does it take to pass %s?" % (n(L), v, what),
              W("q1", "Train %s m long, speed %d km/hr" % (n(L), v), "given", True), W("q2", story2, "given", True)),
            B("To pass, the whole train has to go by, front to back. So the train must travel its own length: %s metres." % n(L),
              MARK("q1", "%s m" % n(L), "underline"),
              FIG("f1", {"kind": "journey", "places": ["Man" if past == "man" else "Pole", "Front of train"], "legs": [{"top": "%s m" % n(L), "bottom": "? seconds"}]})),
            B("The length is in metres and the answer is in seconds. But the speed is in kilometres per hour. Which units should the speed be in?",
              MARK("q1", "km/hr", "underline"),
              ask=ASK(["metres per second", "kilometres per second", "leave it in km per hour"], 0,
                      "We want metres to match the train, and seconds to match the answer. So we change the speed into metres per second.", rot=k)),
            B("In 1 hour the train goes %d kilometres. 1 kilometre is 1000 metres, so that is %d metres." % (v, v * 1000),
              W("f", "1 km = 1000 m", label=True), W("c1", "%d × 1000 = %d" % (v, v * 1000))),
            B("And 1 hour is 60 times 60 seconds, which is 3600 seconds. So the train goes %d metres in 3600 seconds." % (v * 1000),
              W("c2", "60 × 60 = 3600"), W("c3", "%d m in 3600 seconds" % (v * 1000), label=True)),
            B("%d shared over 3600 seconds is %s. So in each second the train goes %s metres." % (v * 1000, n(s), n(s)),
              W("c4", "%d ÷ 3600 = %s" % (v * 1000, n(s))), W("c5", "%d km/hr = %s m/s" % (v, n(s)), label=True),
              MARK("c5", "%s m/s" % n(s), "box")),
            B("%s metres every second, and %s metres to cover. How long does that take?" % (n(s), n(L)),
              ask=ASK(["%d seconds" % t, "%s seconds" % n(L * s) if L * s != t else "%d seconds" % (t + 1), "%d seconds" % (t * 2)], 0,
                      "Each second the train moves %s metres. Count how many lots of %s fit into %s." % (n(s), n(s), n(L)), rot=k + 1)),
            B("%s divided by %s is %d. The train passes in %d seconds." % (n(L), n(s), t, t),
              W("c6", "%s ÷ %s = %d" % (n(L), n(s), t)), W("ans", "Time = %d seconds" % t, "answer", True),
              MARK("ans", "%d seconds" % t)),
            B("The slip to watch for is dividing %s by %d straight away. That mixes metres with kilometres, and seconds with hours." % (n(L), v)),
            B("So match the units first. Then time is distance divided by speed."),
        ]
    else:
        q = "A train running at %d km/hr crosses %s in %d seconds. What is the length of the train?" % (v, what, t)
        need(s * t == L and F(v * 1000, 3600) * t == L, "train length two ways")
        ans = "%s m" % n(L)
        wrong = [
            ("%d m" % (v * t), "This multiplies km/hr by seconds without changing the speed into m/s first."),
            ("%s m" % n(F(v * t * 1000, 60)), "This divides by sixty only once, as if the time were in minutes."),
            ("%s m" % n(2 * L), "This counts the distance twice. Crossing a pole, the train moves just its own length."),
            ("%s m" % n(F(v) * 18 / 5 * t), "This changes the speed the other way round, multiplying by 18 and dividing by 5."),
        ]
        hints = [
            "While the train crosses %s, it moves forward by exactly its own length." % what,
            "Change %d km/hr into metres per second: multiply by 5 and divide by 18. Then multiply by the %d seconds." % (v, t),
            "A similar one: a train at 36 km/hr moves 36 × 5 ÷ 18 = 10 m each second, so in 12 seconds it moves 10 × 12 = 120 m.",
        ]
        steps = [
            "Speed in m/s = %d × 5 ÷ 18 = %s." % (v, n(s)),
            "In %d seconds the train moves %s × %d = %s metres." % (t, n(s), t, n(L)),
            "That distance is the length of the train, so the train is %s m long." % n(L),
        ]
        thing = "man" if past == "man" else "pole"
        beats = [
            B("A train running at %d kilometres per hour crosses %s in %d seconds. We want the length of the train." % (v, what, t),
              W("q1", "Speed %d km/hr, crosses a %s in %d seconds" % (v, thing, t), "given", True),
              W("q2", "Length of train = ? m", "given", True)),
            B("While the train crosses, from its front reaching the %s to its back end clearing it, how far does it travel?" % thing,
              ask=ASK(["%d kilometres" % v, "exactly its own length", "%d metres" % t], 1,
                      "The %s stays still while the whole train slides past. So the train moves forward by exactly one train length." % thing, rot=k)),
            B("So the length of the train is the distance it covers in %d seconds. But the speed is per hour, and our time is in seconds. Let's change the speed into metres per second." % t,
              W("c0", "Length = distance covered in %d seconds" % t, label=True), MARK("q1", "km/hr", "underline")),
            B("In 1 hour the train goes %d kilometres. 1 kilometre is 1000 metres, so that is %d metres." % (v, v * 1000),
              W("f", "1 km = 1000 m", label=True), W("c1", "%d × 1000 = %d" % (v, v * 1000))),
            B("An hour has 60 minutes, and %d shared over 60 is %s metres each minute. A minute has 60 seconds, and %s shared over 60 is %s metres each second." % (
                v * 1000, n(F(v * 1000, 60)), n(F(v * 1000, 60)), n(s)),
              W("c2", "%d ÷ 60 = %s" % (v * 1000, n(F(v * 1000, 60)))), W("c3", "%s ÷ 60 = %s" % (n(F(v * 1000, 60)), n(s))),
              W("c4", "%d km/hr = %s m/s" % (v, n(s)), label=True), MARK("c4", "%s m/s" % n(s), "box")),
            B("Now the units match. %s metres every second, for %d seconds. What do we work out?" % (n(s), t),
              ask=ASK(["%d × %d" % (v, t), "%s × %d" % (n(s), t), "%d ÷ %s" % (t, n(s))], 1,
                      "Every second adds another %s metres, so %d seconds means %d lots of %s." % (n(s), t, t, n(s)), rot=k + 2)),
            B("%s times %d is %s. The train is %s metres long." % (n(s), t, n(L), n(L)),
              W("c6", "%s × %d = %s" % (n(s), t, n(L))), W("ans", "Length of train = %s m" % n(L), "answer", True),
              MARK("ans", "%s m" % n(L))),
            B("Check it. %s metres, at %s metres each second, takes %s divided by %s, which is %d seconds. That matches." % (n(L), n(s), n(L), n(s), t),
              W("chk", "%s ÷ %s = %d" % (n(L), n(s), t))),
            B("So when a train crosses a pole, the distance is the train's own length. Get the speed into metres per second, then multiply by the seconds."),
        ]
    return tpl, item(q=q, ans=ans, ans_note="Yes! At %s m/s for %d seconds the train moves %s m, its own length." % (n(s), t, n(L)),
                     wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=("pole", v, t, tpl))


def m_rate_scale(rng, k):
    tpl = "ab"[k % 2]
    name, he, his, him = person(rng)
    if tpl == "a":
        r = rng.choice([50, 60, 75, 80, 90, 100])
        t = rng.choice([4, 5, 6, 8, 9, 12, 15, 18])
        d = r * t
        km = F(r * 60, 1000)
        need(F(d, t) * 60 / 1000 == km and F(d * 60, t * 1000) == km, "rate two ways")
        q = "%s walks %d metres in %d minutes. At the same speed, how many kilometres will %s walk in one hour?" % (name, d, t, he)
        ans = n(km) + " km"
        wrong = [
            ("%d km" % (r * 60), "This finds the metres walked in one hour but does not change them into kilometres."),
            (n(F(d * 60, 1000)) + " km", "This multiplies by sixty without first finding the distance for one minute."),
            (n(F(r, 10)) + " km", "This uses a hundred minutes in an hour instead of sixty."),
            ("%d km" % r, "This is the metres walked in one minute, not the kilometres walked in one hour."),
        ]
        hints = [
            "First find how far %s walks in one minute. Then think about the 60 minutes in an hour." % he,
            "In one minute %s walks %d ÷ %d metres. Multiply that by 60, then change metres into kilometres." % (he, d, t),
            "A similar one: 700 metres in 10 minutes is 70 metres a minute, so 70 × 60 = 4200 metres in an hour, which is 4.2 km.",
        ]
        steps = [
            "In one minute %s walks %d ÷ %d = %d metres." % (he, d, t, r),
            "In one hour (60 minutes) %s walks %d × 60 = %d metres." % (he, r, r * 60),
            "Change metres into kilometres: %d ÷ 1000 = %s." % (r * 60, n(km)),
            "So %s walks %s km in one hour." % (he, n(km)),
        ]
        beats = [
            B("%s walks %d metres in %d minutes. How many kilometres will %s walk in one hour at the same speed?" % (name, d, t, he),
              W("q1", "%d m in %d minutes" % (d, t), "given", True), W("q2", "Distance in 1 hour = ? km", "given", True)),
            B("A good first step is the distance for just one minute. Which sum gives it?",
              ask=ASK(["%d ÷ %d" % (d, t), "%d × %d" % (d, t), "%d − %d" % (d, t)], 0,
                      "The %d metres are shared evenly over %d minutes. One minute's share is %d divided by %d." % (d, t, d, t), rot=k)),
            B("%d divided by %d is %d. So %s walks %d metres every minute." % (d, t, r, he, r),
              W("c1", "%d ÷ %d = %d" % (d, t, r)), W("c2", "1 minute: %d m" % r, label=True)),
            B("One hour is 60 minutes. So in an hour %s walks 60 lots of %d metres, which is %d metres." % (he, r, r * 60),
              W("c3", "1 hour = 60 minutes", label=True), W("c4", "%d × 60 = %d" % (r, r * 60))),
            B("The answer is wanted in kilometres. How do we change %d metres into kilometres?" % (r * 60),
              W("f", "1 km = 1000 m", label=True),
              ask=ASK(["divide by 1000", "multiply by 1000", "divide by 100"], 0,
                      "1000 metres make just 1 kilometre, so we count the thousands: divide by 1000.", rot=k + 1)),
            B("%d divided by 1000 is %s. So %s walks %s kilometres in one hour." % (r * 60, n(km), he, n(km)),
              W("c5", "%d ÷ 1000 = %s" % (r * 60, n(km))), W("ans", "Distance in 1 hour = %s km" % n(km), "answer", True),
              MARK("ans", "%s km" % n(km))),
            B("Check it. %s kilometres is %d metres, and %d shared over 60 minutes is %d metres a minute, as before." % (n(km), r * 60, r * 60, r),
              W("k1", "%d ÷ 60 = %d" % (r * 60, r))),
            B("So find the distance for one unit of time first. Then scale up, and change the units at the end."),
        ]
        key = ("walk", d, t)
        note = "Yes! %d metres a minute for 60 minutes is %d metres, which is %s km." % (r, r * 60, n(km))
    else:
        r = rng.choice([2, 3, 4, 5, 6, 8, 12])
        t = rng.choice([3, 4, 5, 6])
        T = rng.choice([15, 20, 25, 30, 35, 40, 45])
        d, ans_m = r * t, r * T
        retry_unless(T % t != 0 or T // t > 2)
        need(F(d, t) * T == ans_m and F(d * T, t) == ans_m, "rate two ways")
        crawler = rng.choice(["A tortoise", "A snail", "A caterpillar", "A toy robot"])
        q = "%s moves %d metres in %d minutes. At the same speed, how far will it move in %d minutes?" % (crawler, d, t, T)
        ans = "%d m" % ans_m
        wrong = [
            ("%d m" % (d * T), "This multiplies the distance by the new time, but that distance took several minutes, not one."),
            ("%d m" % (r * (T - t)), "This finds only the extra distance after the first few minutes."),
            ("%d m" % (d + T - t), "This adds the extra minutes on as if they were metres."),
        ]
        hints = [
            "Find how far it moves in one minute first.",
            "In one minute it moves %d ÷ %d metres. Then multiply by %d." % (d, t, T),
            "A similar one: 14 metres in 7 minutes is 2 metres a minute, so in 30 minutes it moves 2 × 30 = 60 metres.",
        ]
        steps = [
            "In one minute it moves %d ÷ %d = %d metres." % (d, t, r),
            "In %d minutes it moves %d × %d = %d metres." % (T, r, T, ans_m),
            "So it moves %d m." % ans_m,
        ]
        beats = [
            B("It moves %d metres in %d minutes. How far will it move in %d minutes at the same speed?" % (d, t, T),
              W("q1", "%d m in %d minutes" % (d, t), "given", True), W("q2", "Distance in %d minutes = ?" % T, "given", True)),
            B("Start with the distance for just one minute. Which sum gives it?",
              ask=ASK(["%d ÷ %d" % (d, t), "%d × %d" % (d, t), "%d + %d" % (d, t)], 0,
                      "The %d metres are spread evenly over %d minutes, so one minute's share is %d divided by %d." % (d, t, d, t), rot=k)),
            B("%d divided by %d is %d. So it moves %d metres every minute." % (d, t, r, r),
              W("c1", "%d ÷ %d = %d" % (d, t, r)), W("c2", "1 minute: %d m" % r, label=True)),
            B("Now %d minutes. That is %d lots of %d metres." % (T, T, r),
              W("c3", "%d × %d = %d" % (r, T, ans_m))),
            B("So it moves %d metres." % ans_m,
              W("ans", "Distance in %d minutes = %d m" % (T, ans_m), "answer", True), MARK("ans", "%d m" % ans_m)),
            B("Check it. %d metres shared over %d minutes is %d metres a minute, just as before." % (ans_m, T, r),
              W("k1", "%d ÷ %d = %d" % (ans_m, T, r))),
            B("So when the speed is steady: find one minute first, then multiply."),
        ]
        key = ("crawl", d, t, T)
        note = "Yes! %d metres a minute for %d minutes is %d metres." % (r, T, ans_m)
    return tpl, item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=key)


TOWNS = [("Rampur", "Sitapur"), ("Kalyan", "Nagpur"), ("Alipur", "Bhimgarh"), ("Chandpur", "Devnagar"),
         ("Nandgaon", "Sonpur"), ("Ratangarh", "Madhupur"), ("Lalgudi", "Kodur"), ("Hirapur", "Moti Nagar")]


def _count_on(dep, arr):
    """Lines for counting on from dep to arr (minutes after midnight), as the lessons do it."""
    D = arr - dep
    dm = dep % 60
    first = (60 - dm) % 60
    hours = (D - first) // 60
    last = (D - first) % 60
    return first, hours, last


def m_clock_journey(rng, k):
    tpl = "ab"[k % 2]
    v = rng.choice([36, 40, 45, 48, 50, 54, 60, 64, 72, 80])
    D = rng.choice([90, 105, 120, 135, 140, 150, 160, 165, 180, 195, 200, 210, 225, 240, 270])
    dist = F(v * D, 60)
    retry_unless(dist.denominator == 1)
    dep = rng.choice(range(5 * 60, 14 * 60, 5))
    retry_unless(dep % 60 != 0)
    arr = dep + D
    H, M = divmod(D, 60)
    retry_unless(M in (0, 15, 30, 45))
    need(F(v) * H + F(v * M, 60) == dist, "distance two ways")
    a, b = rng.choice(TOWNS)
    if tpl == "a":
        q = "A bus leaves %s at %s and reaches %s at %s the same day. It travels at a steady %d km/hr. How far apart are the two towns?" % (a, clock(dep), b, clock(arr), v)
        ans = "%s km" % n(dist)
        wrong = []
        naive_h = arr // 60 - dep // 60
        naive_m = abs(arr % 60 - dep % 60)
        naive = naive_h * 60 + naive_m
        if naive != D:
            wrong.append(("%s km" % n(F(v * naive, 60)), "This takes away the hours and the minutes separately and so gets the journey time off by an hour. Count on from the start time instead."))
        dec = F(H) + F(M, 100)
        wrong.append(("%s km" % n(v * dec), "This writes the journey time as a decimal, with the minutes after the point. An hour has sixty minutes, not a hundred."))
        wrong.append(("%s km" % n(F(v * H)), "This leaves out the extra minutes of the journey."))
        wrong.append(("%s km" % n(F(v * (D + 60), 60)), "This counts one hour too many in the journey time."))
        first, hours, last = _count_on(dep, arr)
        hints = [
            "First find how long the journey takes, by counting on from %s to %s." % (clock(dep), clock(arr)),
            "Count on to the next full hour, then whole hours, then the last few minutes. Then distance = speed × time.",
            "A similar one: from 9:40 am to 12:10 pm is 20 minutes, then 2 hours, then 10 minutes, which is 2 hours 30 minutes. At 30 km/hr that is 30 × 2.5 = 75 km.",
        ]
        steps = [
            "From %s to %s is %s." % (clock(dep), clock(arr), hm(D)),
            "%s is %s." % (cap(hm(D)), hrs(F(D, 60))),
            "Distance = %d × %s = %s km." % (v, n(F(D, 60)), n(dist)),
            "So the towns are %s km apart." % n(dist),
        ]
        story_lines = [W("q1", "Leaves %s, arrives %s" % (clock(dep), clock(arr)), "given", True),
                       W("q2", "Speed %d km/hr. Distance = ? km" % v, "given", True)]
        count_lines = []
        parts = [p for p in (first, last) if p]
        say_count = "Count on from %s in friendly jumps: up to the next o'clock, on through the whole hours, then the last bit." % clock(dep).replace(":", " ")
        if len(parts) == 2:
            count_lines.append(W("c1", "%d + %d = %d" % (first, last, first + last)))
        count_lines.append(W("c2", "Journey time = %s" % hm(D), label=True))
        beats = [
            B("A bus leaves at %s and arrives at %s. Its speed is %d kilometres per hour. How far apart are the towns?" % (
                clock(dep).replace(":", " "), clock(arr).replace(":", " "), v), *story_lines),
            B("First, the journey time. " + say_count + " How long is that altogether?",
              ask=ASK([hm(D), hm(D + 60), hm(D - 30) if D > 30 else hm(D + 30)], 0,
                      "Jump to the next full hour, then count the whole hours, then add the minutes at the end.", rot=k)),
            B("The jumps come to %s." % hm(D), *count_lines),
        ]
        if M == 0:
            beats.append(B("The bus goes %d kilometres in every hour, for %d hours. %d times %d is %s." % (v, H, v, H, n(dist)),
                           W("d1", "%d × %d = %s" % (v, H, n(dist)))))
        else:
            # The whole time at once (the journey board plays this step), then a check in two parts.
            fr = F(M, 60)
            beats.append(B("%d minutes is %d out of the 60 minutes in an hour, so %s is %s hours. Distance is speed times time: %d times %s is %s kilometres." % (
                M, M, hm(D), n(F(D, 60)), v, n(F(D, 60)), n(dist)),
                           W("d0a", "1 hour = 60 minutes", label=True),
                           W("d0", "%s = %s hours" % (hm(D), n(F(D, 60))), label=True),
                           W("d1", "%d × %s = %s" % (v, n(F(D, 60)), n(dist)))))
        beats += [
            B("So the two towns are %s kilometres apart." % n(dist),
              W("ans", "Distance = %s km" % n(dist), "answer", True), MARK("ans", "%s km" % n(dist))),
        ]
        if M == 0:
            beats.append(B("Check with the whole time at once. %s hours times %d is %s. It matches." % (n(F(D, 60)), v, n(dist)),
                           W("chk", "%s × %d = %s" % (n(F(D, 60)), v, n(dist)))))
        else:
            beats.append(B("Check it in two parts. In the %d whole hours the bus goes %d times %d, which is %d kilometres. In %d minutes it goes %s. Together that is %s." % (
                H, v, H, v * H, M, n(F(v * M, 60)), n(dist)),
                           W("k1", "%d × %d = %d" % (v, H, v * H)),
                           W("k2", "%d × %d ÷ 60 = %s" % (v, M, n(F(v * M, 60)))),
                           W("k3", "%d + %s = %s" % (v * H, n(F(v * M, 60)), n(dist)))))
        beats += [
            B("So count on to find the time first. Then distance is speed times time."),
        ]
        note = "Yes! The journey takes %s, and %d km/hr for that long is %s km." % (hm(D), v, n(dist))
        key = ("clockA", v, D, dep)
    else:
        name, he, his, him = person(rng)
        q = "%s leaves home at %s and drives %s km at a steady %d km/hr without stopping. At what time does %s arrive?" % (name, clock(dep), n(dist), v, he)
        ans = clock(arr)
        wrong = []
        slip = _decimal_hour_slip(F(D, 60))
        if slip:
            wrong.append((clock(dep + slip), "This adds the hours as a decimal, reading the part after the point as minutes. An hour has sixty minutes."))
        wrong.append((clock(arr - 60), "This counts one hour too few when adding the journey time."))
        wrong.append((clock(arr + 60), "This counts one hour too many when adding the journey time."))
        wrong.append((clock(dep + H * 60), "This adds only the whole hours and leaves out the extra minutes."))
        wrong.append((clock(arr + 12 * 60), "This mixes up am and pm. Check which half of the day the drive ends in."))
        hints = [
            "First find how long the drive takes: time = distance ÷ speed.",
            "%s km at %d km/hr takes %s ÷ %d hours. Turn that into hours and minutes, then add it on to %s." % (n(dist), v, n(dist), v, clock(dep)),
            "A similar one: 90 km at 60 km/hr takes 90 ÷ 60 = 1.5 hours, which is 1 hour 30 minutes. Leaving at 8:45 am, you arrive at 10:15 am.",
        ]
        steps = ["Time = %s ÷ %d = %s." % (n(dist), v, hrs(F(D, 60)))]
        if M:
            steps.append("%s is %s." % (hrs(F(D, 60)), hm(D)))
        steps += ["%s + %s = %s." % (clock(dep), hm(D), clock(arr)),
                  "So %s arrives at %s." % (he, clock(arr))]
        beats = [
            B("%s leaves at %s and drives %s kilometres at %d kilometres per hour. When does %s arrive?" % (name, clock(dep).replace(":", " "), n(dist), v, he),
              W("q1", "Leaves %s, %s km at %d km/hr" % (clock(dep), n(dist), v), "given", True),
              W("q2", "Arrives at = ?", "given", True)),
            B("First the time the drive takes. Which sum gives it, in hours?",
              ask=ASK(["%s ÷ %d" % (n(dist), v), "%s × %d" % (n(dist), v), "%d ÷ %s" % (v, n(dist))], 0,
                      "Each hour covers %d kilometres, so we count how many lots of %d fit into %s." % (v, v, n(dist)), rot=k)),
            B("%s divided by %d is %s hours." % (n(dist), v, n(F(D, 60))),
              W("c1", "%s ÷ %d = %s" % (n(dist), v, n(F(D, 60))))),
        ]
        if M:
            beats.append(B("The part after the whole hours is a part of an hour, and 1 hour is 60 minutes. That part is %d minutes. So the drive takes %s." % (M, hm(D)),
                           W("c2", "1 hour = 60 minutes", label=True), W("c3", "%s × 60 = %d" % (n(F(D, 60)), D)),
                           W("c4", "Journey time = %s" % hm(D), label=True)))
        else:
            beats.append(B("So the drive takes %s." % hm(D), W("c4", "Journey time = %s" % hm(D), label=True)))
        mid = dep + H * 60
        adds = [W("a1", "%s + %s = %s" % (clock(dep), hm(H * 60), clock(mid)), label=True)] if H else []
        if M:
            adds.append(W("a2", "%s + %d minutes = %s" % (clock(mid), M, clock(arr)), label=True))
        beats += [
            B("Now add it on to the start time: first the whole hours, then the minutes. Watch for passing an o'clock.", *adds),
            B("So %s arrives at %s." % (he, clock(arr).replace(":", " ")),
              W("ans", "Arrives at %s" % clock(arr), "answer", True), MARK("ans", clock(arr))),
            B("Check by counting back. From %s, go back %s, and you reach %s, the start." % (clock(arr).replace(":", " "), hm(D), clock(dep).replace(":", " "))),
            B("So find the journey time with distance divided by speed, change it into hours and minutes, then count on from the start."),
        ]
        note = "Yes! The drive takes %s, and %s after %s is %s." % (hm(D), hm(D), clock(dep), clock(arr))
        key = ("clockB", v, D, dep)
    return tpl, item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=key)


def m_return_journey(rng, k):
    tpl = "ab"[k % 2]
    name, he, his, him = person(rng)
    v1 = rng.choice([40, 45, 48, 50, 54, 60, 64, 72, 75, 80, 90])
    t1 = rng.choice([2, 3, 4, 5, 6, 8])
    d = v1 * t1
    c = rng.choice([5, 6, 8, 9, 10, 12, 15, 16, 18, 20])
    v2 = v1 - c if tpl == "a" else v1 + c
    retry_unless(v2 > 20)
    t2 = F(d * 60, v2)
    retry_unless(t2.denominator == 1 and t2 % 15 == 0 and t2 != t1 * 60)
    t2 = int(t2)
    need(F(d, v2) * 60 == t2 and F(d, F(d, t1) + (c if tpl == "b" else -c)) * 60 == t2, "return time two ways")
    if tpl == "a":
        q = "%s drives %d km from home to a fair in %d hours. On the way back %s drives %d km/hr slower. How long does the return journey take?" % (name, d, t1, he, c)
    else:
        q = "A truck covers %d km from a farm to a market in %d hours. On the way back the road is clear and it goes %d km/hr faster. How long does the return journey take?" % (d, t1, c)
    wrong = [(hm(t1 * 60), "This forgets that the speed changed on the way back.")]
    other = v1 + c if tpl == "a" else v1 - c
    ot = F(d * 60, other)
    if ot.denominator == 1 and ot > 0:
        wrong.append((hm(int(ot)), "This changes the speed the other way. Read again whether the return is faster or slower."))
    slip = _decimal_hour_slip(F(t2, 60))
    if slip:
        wrong.append((hm(slip), "This reads the decimal part of the hours as minutes. An hour has sixty minutes, not a hundred."))
    wrong.append((hm(t1 * 60 + c) if tpl == "a" else hm(max(t1 * 60 - c, 30)), "This changes the time by the same number as the speed. First find the new speed, then the new time."))
    slower = "slower" if tpl == "a" else "faster"
    hints = [
        "First find the speed on the way there, then the new speed on the way back.",
        "Speed there = %d ÷ %d km/hr. The way back is %d km/hr %s. Then time = distance ÷ speed." % (d, t1, c, slower),
        "A similar one: 120 km in 3 hours is 40 km/hr. Coming back 10 km/hr faster is 50 km/hr, so it takes 120 ÷ 50 = 2.4 hours, which is 2 hours 24 minutes.",
    ]
    op = "−" if tpl == "a" else "+"
    steps = [
        "Speed there = %d ÷ %d = %d km/hr." % (d, t1, v1),
        "Speed back = %d %s %d = %d km/hr." % (v1, op, c, v2),
        "Time back = %d ÷ %d = %s%s." % (d, v2, hrs(F(t2, 60)), (", which is " + hm(t2)) if t2 % 60 else ""),
        "So the return journey takes %s." % hm(t2),
    ]
    beats = [
        B("The trip there is %d kilometres in %d hours. On the way back the speed is %d kilometres per hour %s. How long is the way back?" % (d, t1, c, slower),
          W("q1", "%d km in %d hours" % (d, t1), "given", True),
          W("q2", "Back: %d km/hr %s. Time back = ?" % (c, slower), "given", True)),
        B("The time depends on the speed, so first find the speed on the way there. %d kilometres in %d hours is %d kilometres in each hour." % (d, t1, v1),
          W("c1", "%d ÷ %d = %d" % (d, t1, v1))),
        B("Now the speed on the way back. What is it?",
          ask=ASK(["%d km per hour" % v2, "%d km per hour" % other, "%d km per hour" % v1], 0,
                  "The way back is %d kilometres per hour %s than %d, so we %s %d." % (c, slower, v1, "take away" if tpl == "a" else "add", c), rot=k)),
        B("%d %s %d is %d kilometres per hour." % (v1, "minus" if tpl == "a" else "plus", c, v2),
          W("c2", "%d %s %d = %d" % (v1, op, c, v2))),
        B("The distance back is the same %d kilometres. Time is distance divided by speed: %d divided by %d is %s hours." % (d, d, v2, n(F(t2, 60))),
          W("c3", "%d ÷ %d = %s" % (d, v2, n(F(t2, 60))))),
    ]
    if t2 % 60:
        beats.append(B("In hours and minutes, with 60 minutes in an hour, that is %s." % hm(t2),
                       W("c4", "%s × 60 = %d" % (n(F(t2, 60)), t2)), W("c5", "%d minutes = %s" % (t2, hm(t2)), label=True)))
    beats += [
        B("So the return journey takes %s." % hm(t2),
          W("ans", "Time back = %s" % hm(t2), "answer", True), MARK("ans", hm(t2))),
        B("Check it. %d kilometres per hour for %s hours is %d times %s, which is %d kilometres. That is the whole road." % (v2, n(F(t2, 60)), v2, n(F(t2, 60)), d),
          W("k1", "%d × %s = %d" % (v2, n(F(t2, 60)), d))),
        B("So when the speed changes, find the new speed first. The distance stays the same, and time is distance divided by speed."),
    ]
    return tpl, item(q=q, ans=hm(t2), ans_note="Yes! The new speed is %d km/hr, so %d km takes %s." % (v2, d, hm(t2)),
                     wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=("return", v1, t1, c, tpl))


# ── Hard ─────────────────────────────────────────────────────────────────────

def h_train_platform(rng, k):
    tpl = "ab"[k % 2]
    v = rng.choice([36, 54, 72, 90, 108])
    s = kmh_to_ms(v)
    L = rng.choice(range(100, 401, 20))
    P = rng.choice(range(100, 601, 20))
    total = L + P
    t = F(total) / s
    retry_unless(t.denominator == 1 and 10 <= t <= 60)
    t = int(t)
    what = rng.choice(["platform", "bridge", "tunnel"])
    need(F(total * 18, 5 * v) == t, "platform time two ways")
    if tpl == "a":
        q = "A train %d m long is running at %d km/hr. How long will it take to cross a %s %d m long?" % (L, v, what, P)
        ans = "%d seconds" % t
        wrong = []
        for val, note in [(F(P) / s, "This uses only the length of the %s. The train must also move its own length to clear it." % what),
                          (F(L) / s, "This uses only the train's own length, as if passing a pole."),
                          (F(total, v), "This divides by the speed in km/hr without changing it into m/s."),
                          (F(abs(P - L)) / s, "This takes one length from the other. The two lengths must be added.")]:
            if val > 0 and (val * 100).denominator == 1:
                wrong.append((sec(val), note))
        hints = [
            "To cross the %s completely, the train moves the %s's length and its own length." % (what, what),
            "The distance is %d + %d metres. Change %d km/hr into m/s by multiplying by 5 and dividing by 18." % (L, P, v),
            "A similar one: a train 100 m long at 36 km/hr (10 m/s) crosses a 150 m bridge in (100 + 150) ÷ 10 = 25 seconds.",
        ]
        steps = [
            "Distance to cover = %d + %d = %d m." % (L, P, total),
            "Speed in m/s = %d × 5 ÷ 18 = %s." % (v, n(s)),
            "Time = %d ÷ %s = %d." % (total, n(s), t),
            "So it takes %d seconds." % t,
        ]
        key_line = W("ask_total", "%d + %d = %d" % (L, P, total))
        beats = [
            B("A train %d metres long runs at %d kilometres per hour. How long does it take to cross a %s %d metres long?" % (L, v, what, P),
              W("q1", "Train %d m long, speed %d km/hr" % (L, v), "given", True),
              W("q2", "Crosses a %d m %s in ? seconds" % (P, what), "given", True)),
            B("The crossing starts when the front of the train reaches the %s, and ends when the back of the train leaves it. How far does the front of the train move?" % what,
              ask=ASK(["%d m, the %s only" % (P, what), "%d m, both lengths" % total, "%d m, the train only" % L], 1,
                      "When the back of the train leaves the %s, the front is a whole train length past its far end. So it moves the %s and its own length." % (what, what), rot=k)),
            B("So the train must move %d plus %d, which is %d metres." % (L, P, total), key_line),
            B("The speed is in kilometres per hour, but we want seconds. 1 kilometre is 1000 metres, so in 1 hour the train goes %d metres." % (v * 1000),
              W("f", "1 km = 1000 m", label=True), W("c1", "%d × 1000 = %d" % (v, v * 1000))),
            B("1 hour is 3600 seconds. %d shared over 3600 seconds is %s metres each second." % (v * 1000, n(s)),
              W("c2", "60 × 60 = 3600"), W("c3", "%d ÷ 3600 = %s" % (v * 1000, n(s))),
              W("c4", "%d km/hr = %s m/s" % (v, n(s)), label=True)),
            B("%d metres at %s metres each second. %d divided by %s is %d." % (total, n(s), total, n(s), t),
              W("c5", "%d ÷ %s = %d" % (total, n(s), t))),
            B("So the train takes %d seconds to cross the %s." % (t, what),
              W("ans", "Time = %d seconds" % t, "answer", True), MARK("ans", "%d seconds" % t)),
            B("Check it. In %d seconds at %s metres each second, the train moves %d times %s, which is %d metres: both lengths." % (t, n(s), t, n(s), total),
              W("chk", "%d × %s = %d" % (t, n(s), total))),
            B("So for a platform, bridge or tunnel, the distance is the train's length plus the other length. Match the units, then divide."),
        ]
        note = "Yes! %d m at %s m/s takes %d seconds." % (total, n(s), t)
    else:
        q = "A train %d m long, running at %d km/hr, crosses a %s in %d seconds. How long is the %s?" % (L, v, what, t, what)
        need(s * t - L == P, "platform length two ways")
        ans = "%d m" % P
        wrong = [("%d m" % total, "This is the whole distance the train moves. Take away the train's own length."),
                 ("%d m" % (total + L), "This adds the train's length instead of taking it away."),
                 ("%d m" % (v * t - L), "This multiplies by the speed in km/hr without changing it into m/s."),
                 ("%s m" % n(F(v) * 18 / 5 * t - L), "This changes the speed the other way round, multiplying by 18 and dividing by 5.")]
        wrong = [w for w in wrong if not w[0].startswith("-")]
        hints = [
            "In crossing, the train moves the %s's length and its own length together." % what,
            "Change %d km/hr into m/s, multiply by %d seconds to get the total distance, then take away the train's length." % (v, t),
            "A similar one: at 36 km/hr (10 m/s) for 30 seconds a train moves 300 m. If the train is 120 m long, the bridge is 300 − 120 = 180 m.",
        ]
        steps = [
            "Speed in m/s = %d × 5 ÷ 18 = %s." % (v, n(s)),
            "Distance moved in %d seconds = %s × %d = %d m." % (t, n(s), t, total),
            "This is the train plus the %s, so the %s is %d − %d = %d m." % (what, what, total, L, P),
            "So the %s is %d m long." % (what, P),
        ]
        beats = [
            B("A train %d metres long runs at %d kilometres per hour and crosses a %s in %d seconds. How long is the %s?" % (L, v, what, t, what),
              W("q1", "Train %d m long, speed %d km/hr" % (L, v), "given", True),
              W("q2", "Crosses the %s in %d seconds. Length = ?" % (what, t), "given", True)),
            B("First the speed in metres per second. 1 kilometre is 1000 metres and 1 hour is 3600 seconds, so %d kilometres per hour is %s metres each second." % (v, n(s)),
              W("f", "1 km = 1000 m", label=True), W("c1", "%d × 1000 = %d" % (v, v * 1000)),
              W("c2", "%d ÷ 3600 = %s" % (v * 1000, n(s)))),
            B("In %d seconds, the train moves %s times %d, which is %d metres." % (t, n(s), t, total),
              W("c3", "%s × %d = %d" % (n(s), t, total))),
            B("Is %d metres the length of the %s?" % (total, what),
              ask=ASK(["yes", "no: take away the train", "no: add the train"], 1,
                      "To cross, the train moves the %s and its own length. So the %s is what is left after taking away the train." % (what, what), rot=k)),
            B("%d minus %d is %d. So the %s is %d metres long." % (total, L, P, what, P),
              W("c4", "%d − %d = %d" % (total, L, P)), W("ans", "Length of %s = %d m" % (what, P), "answer", True),
              MARK("ans", "%d m" % P)),
            B("Check it. Train and %s together: %d plus %d is %d metres, at %s metres each second: %d seconds." % (what, L, P, total, n(s), t),
              W("k1", "%d + %d = %d" % (L, P, total)), W("k2", "%d ÷ %s = %d" % (total, n(s), t))),
            B("So the distance a train moves to cross something is its own length plus the other length."),
        ]
        note = "Yes! The train moves %d m in %d seconds, and %d m of that is the train itself." % (total, t, L)
    return tpl, item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=("plat", L, P, v, tpl))


def h_trains_opposite(rng, k):
    v1 = rng.choice([40, 45, 50, 54, 60, 65, 70, 72])
    v2 = rng.choice([30, 35, 36, 40, 45, 50, 54, 60])
    rel = v1 + v2
    retry_unless(rel % 18 == 0)
    s = kmh_to_ms(rel)
    L1 = rng.choice(range(100, 301, 10))
    L2 = rng.choice(range(100, 301, 10))
    t = F(L1 + L2) / s
    retry_unless(t.denominator == 1 and 5 <= t <= 40)
    t = int(t)
    need(F((L1 + L2) * 18, 5 * (v1 + v2)) == t, "opposite trains two ways")
    q = "Two trains, %d m and %d m long, are running towards each other on parallel tracks at %d km/hr and %d km/hr. How long will they take to cross each other completely?" % (L1, L2, v1, v2)
    ans = "%d seconds" % t
    wrong = []
    diff = abs(v1 - v2)
    if diff:
        val = F(L1 + L2) / kmh_to_ms(diff)
        if (val * 100).denominator == 1:
            wrong.append((sec(val), "This takes the difference of the speeds. Moving towards each other, the speeds add up."))
    for val, note in [(F(max(L1, L2)) / s, "This uses only one train's length. To clear each other, they cover both lengths."),
                      (F(L1 + L2, rel), "This divides by the speed in km/hr without changing it into m/s."),
                      (F(L1 + L2) / kmh_to_ms(v1), "This uses only one train's speed. Both trains close the gap."),
                      (F(t * 2), "This is twice the time. Both speeds together close the gap.")]:
        if val > 0 and (val * 100).denominator == 1:
            wrong.append((sec(val), note))
    hints = [
        "Moving towards each other, the trains close the gap at the two speeds added together.",
        "To cross completely they cover %d + %d metres. Add %d and %d km/hr, then change that into m/s." % (L1, L2, v1, v2),
        "A similar one: trains 100 m and 80 m long at 40 and 50 km/hr close at 90 km/hr, which is 25 m/s, so they cross in 180 ÷ 25 = 7.2 seconds.",
    ]
    steps = [
        "Distance to cover = %d + %d = %d m." % (L1, L2, L1 + L2),
        "Speeds add: %d + %d = %d km/hr, which is %d × 5 ÷ 18 = %s m/s." % (v1, v2, rel, rel, n(s)),
        "Time = %d ÷ %s = %d." % (L1 + L2, n(s), t),
        "So they cross each other in %d seconds." % t,
    ]
    beats = [
        B("Two trains, %d metres and %d metres long, run towards each other at %d and %d kilometres per hour. How long do they take to cross each other completely?" % (L1, L2, v1, v2),
          W("q1", "Trains %d m and %d m long, towards each other" % (L1, L2), "given", True),
          W("q2", "Speeds %d km/hr and %d km/hr. Time = ?" % (v1, v2), "given", True)),
        B("They meet front to front, and they are clear when their back ends pass. How far do they travel between them?",
          ask=ASK(["%d m" % (L1 + L2), "%d m" % max(L1, L2), "%d m" % abs(L1 - L2) if L1 != L2 else "0 m"], 0,
                  "Each train has to get its whole length past the other. So together they cover both lengths.", rot=k)),
        B("%d plus %d is %d metres." % (L1, L2, L1 + L2), W("c1", "%d + %d = %d" % (L1, L2, L1 + L2))),
        B("Each hour, one train closes %d kilometres of the gap and the other closes %d. Together they close %d kilometres per hour." % (v1, v2, rel),
          W("c2", "%d + %d = %d" % (v1, v2, rel))),
        B("Now into metres per second. %d kilometres is %d metres, shared over 3600 seconds, which is %s metres each second." % (rel, rel * 1000, n(s)),
          W("c3", "%d × 1000 = %d" % (rel, rel * 1000)), W("c4", "%d ÷ 3600 = %s" % (rel * 1000, n(s)))),
        B("%d metres at %s metres each second: %d divided by %s is %d seconds." % (L1 + L2, n(s), L1 + L2, n(s), t),
          W("c5", "%d ÷ %s = %d" % (L1 + L2, n(s), t))),
        B("So they cross each other in %d seconds." % t,
          W("ans", "Time = %d seconds" % t, "answer", True), MARK("ans", "%d seconds" % t)),
        B("Check it. In %d seconds, at %s metres a second, the gap closes by %d times %s, which is %d metres." % (t, n(s), t, n(s), L1 + L2),
          W("chk", "%d × %s = %d" % (t, n(s), L1 + L2))),
        B("So when two things move towards each other, add their speeds. Trains passing each other cover both lengths."),
    ]
    return "a", item(q=q, ans=ans, ans_note="Yes! Together they close %s m each second, and %d m takes %d seconds." % (n(s), L1 + L2, t),
                     wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=("opp", L1, L2, v1, v2))


def h_overtake(rng, k):
    tpl = "ab"[k % 2]
    if tpl == "a":
        v = rng.choice([45, 50, 54, 60, 63, 72, 75, 81, 90])
        u = rng.choice([3, 4, 5, 6, 9, 12, 15, 18])
        retry_unless((v - u) % 18 == 0)
        L = rng.choice(range(100, 401, 10))
        rel = v - u
        s = kmh_to_ms(rel)
        t = F(L) / s
        retry_unless(t.denominator == 1 and 6 <= t <= 60)
        t = int(t)
        who = rng.choice(["a man walking", "a boy cycling", "a woman jogging"])
        q = "A train %d m long is running at %d km/hr. How long will it take to pass %s at %d km/hr in the same direction?" % (L, v, who, u)
        lengths, total = [L], L
        story = "Train %d m long at %d km/hr" % (L, v)
        story2 = "Passes a person going %d km/hr, same way" % u
    else:
        v = rng.choice([60, 63, 72, 75, 81, 90, 99, 108])
        u = rng.choice([36, 40, 45, 48, 54])
        retry_unless(v > u and (v - u) % 18 == 0)
        L1 = rng.choice(range(100, 301, 10))
        L2 = rng.choice(range(100, 301, 10))
        rel = v - u
        s = kmh_to_ms(rel)
        total = L1 + L2
        t = F(total) / s
        retry_unless(t.denominator == 1 and 10 <= t <= 90)
        t = int(t)
        q = "A fast train %d m long at %d km/hr overtakes a goods train %d m long running at %d km/hr on a parallel track in the same direction. How long does the overtaking take?" % (L1, v, L2, u)
        lengths = [L1, L2]
        story = "Trains %d m and %d m long, same way" % (L1, L2)
        story2 = "Speeds %d km/hr and %d km/hr. Time = ?" % (v, u)
    need(F(total * 18, 5 * (v - u)) == t, "overtake two ways")
    ans = "%d seconds" % t
    wrong = []
    for val, note in [(F(total) / kmh_to_ms(v + u), "This adds the speeds. Moving the same way, the faster one gains only the difference."),
                      (F(total) / kmh_to_ms(v), "This ignores the speed of the one being overtaken."),
                      (F(total, rel), "This divides by the speed in km/hr without changing it into m/s."),
                      (F(min(lengths)) / s if len(lengths) == 2 else F(total) / s * 2, "This doubles the distance. The train only has to get its own length past the person." if len(lengths) == 1 else "This uses only one train's length. Overtaking covers both lengths.")]:
        if val > 0 and (val * 100).denominator == 1:
            wrong.append((sec(val), note))
    hints = [
        "Moving the same way, the faster one gains on the slower one at the difference of their speeds.",
        "Find %d − %d km/hr, change it into m/s, then divide the distance to be gained by it." % (v, u),
        "A similar one: a train at 50 km/hr passing a cyclist at 14 km/hr gains 36 km/hr, which is 10 m/s. If the train is 150 m long it takes 150 ÷ 10 = 15 seconds.",
    ]
    steps = [
        "The speed gained = %d − %d = %d km/hr, which is %d × 5 ÷ 18 = %s m/s." % (v, u, rel, rel, n(s)),
        "Distance to gain = %s m." % ("%d + %d = %d" % (lengths[0], lengths[1], total) if len(lengths) == 2 else str(total)),
        "Time = %d ÷ %s = %d." % (total, n(s), t),
        "So it takes %d seconds." % t,
    ]
    beats = [
        B(("A train %d metres long at %d kilometres per hour passes someone going %d kilometres per hour the same way. How long does it take?" % (L, v, u)) if tpl == "a"
          else ("A fast train, %d metres long at %d kilometres per hour, overtakes a goods train %d metres long at %d kilometres per hour. How long does it take?" % (L1, v, L2, u)),
          W("q1", story, "given", True), W("q2", story2, "given", True)),
        B("Both are moving the same way. How fast does the faster one gain on the slower one?",
          ask=ASK(["%d km per hour" % rel, "%d km per hour" % (v + u), "%d km per hour" % v], 0,
                  "Each hour the faster one goes %d kilometres and the slower one %d. It only gains the difference." % (v, u), rot=k)),
        B("%d minus %d is %d kilometres per hour." % (v, u, rel), W("c1", "%d − %d = %d" % (v, u, rel))),
        B("In metres per second: %d kilometres is %d metres, shared over 3600 seconds, which is %s metres each second." % (rel, rel * 1000, n(s)),
          W("c2", "%d × 1000 = %d" % (rel, rel * 1000)), W("c3", "%d ÷ 3600 = %s" % (rel * 1000, n(s)))),
    ]
    if len(lengths) == 2:
        beats.append(B("To overtake completely it must gain both lengths: %d plus %d is %d metres." % (lengths[0], lengths[1], total),
                       W("c4", "%d + %d = %d" % (lengths[0], lengths[1], total))))
    else:
        beats.append(B("To pass the person, the train must gain its own length, %d metres." % total))
    beats += [
        B("%d divided by %s is %d seconds." % (total, n(s), t),
          W("c5", "%d ÷ %s = %d" % (total, n(s), t)), W("ans", "Time = %d seconds" % t, "answer", True),
          MARK("ans", "%d seconds" % t)),
        B("Check it. Gaining %s metres each second for %d seconds is %d metres." % (n(s), t, total),
          W("chk", "%s × %d = %d" % (n(s), t, total))),
        B("So when both move the same way, use the difference of the speeds."),
    ]
    return tpl, item(q=q, ans=ans, ans_note="Yes! It gains %s m each second, so %d m takes %d seconds." % (n(s), total, t),
                     wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=("over", tuple(lengths), v, u))


AVG_PAIRS = [(30, 60), (40, 60), (20, 30), (15, 10), (24, 40), (60, 90), (36, 45), (12, 24), (45, 30), (40, 10), (50, 75), (60, 40)]


def h_avg_speed(rng, k):
    tpl = "ab"[k % 2]
    name, he, his, him = person(rng)
    if tpl == "a":
        a, b = rng.choice(AVG_PAIRS)
        lcm = a * b // __import__("math").gcd(a, b)
        d = lcm * rng.choice([1, 2])
        retry_unless(d <= 300)
        t1, t2 = F(d, a), F(d, b)
        avg = F(2 * d) / (t1 + t2)
        need(avg == F(2 * a * b, a + b), "average speed two ways")
        retry_unless(avg.denominator == 1)
        q = "%s drives to a town %d km away at %d km/hr and comes back along the same road at %d km/hr. What is %s average speed for the whole journey?" % (name, d, a, b, his)
        legs = [(d, a), (d, b)]
        story = "%d km there at %d km/hr, %d km back at %d km/hr" % (d, a, d, b)
    else:
        a = rng.choice([10, 12, 15, 20, 24, 30])
        b = rng.choice([6, 8, 9, 10, 12, 15, 18])
        retry_unless(a != b)
        t1, t2 = rng.choice([1, 2, 3]), rng.choice([1, 2, 3, 4])
        d1, d2 = a * t1, b * t2
        avg = F(d1 + d2, t1 + t2)
        need(avg == (F(d1, t1) * t1 + F(d2, t2) * t2) / (t1 + t2), "average speed two ways")
        retry_unless(avg.denominator == 1 and avg != F(a + b, 2))
        q = "%s cycles %d km at %d km/hr and then %d km at %d km/hr. What is %s average speed for the whole ride?" % (name, d1, a, d2, b, his)
        legs = [(d1, a), (d2, b)]
        d = None
        story = "%d km at %d km/hr, then %d km at %d km/hr" % (d1, a, d2, b)
    D = sum(x for x, _ in legs)
    T = sum(F(x, y) for x, y in legs)
    ans = "%s km/hr" % n(avg)
    wrong = []
    mid = F(legs[0][1] + legs[1][1], 2)
    if (mid * 100).denominator == 1:
        wrong.append(("%s km/hr" % n(mid), "This averages the two speeds. More time is spent at the slower speed, so the average is lower than halfway."))
    wrong.append(("%d km/hr" % (legs[0][1] + legs[1][1]), "This adds the two speeds. Average speed is total distance ÷ total time."))
    one_part = F(D) / F(legs[1][0], legs[1][1])
    if (one_part * 100).denominator == 1:
        wrong.append(("%s km/hr" % n(one_part), "This divides the whole distance by the time of one part only."))
    first_part = F(D) / F(legs[0][0], legs[0][1])
    if (first_part * 100).denominator == 1:
        wrong.append(("%s km/hr" % n(first_part), "This divides the whole distance by the time of the first part only."))
    hints = [
        "Average speed is not the average of the speeds. It is the total distance divided by the total time.",
        "Find the time for each part: %d ÷ %d and %d ÷ %d hours. Then add the times and the distances." % (legs[0][0], legs[0][1], legs[1][0], legs[1][1]),
        "A similar one: 60 km at 30 km/hr takes 2 hours and 60 km at 60 km/hr takes 1 hour, so the average is 120 ÷ 3 = 40 km/hr.",
    ]
    steps = [
        "Time for the first part = %d ÷ %d = %s; for the second part = %d ÷ %d = %s." % (legs[0][0], legs[0][1], hrs(F(legs[0][0], legs[0][1])), legs[1][0], legs[1][1], hrs(F(legs[1][0], legs[1][1]))),
        "Total distance = %d + %d = %d km and total time = %s hours." % (legs[0][0], legs[1][0], D, n(T)),
        "Average speed = %d ÷ %s = %s km/hr." % (D, n(T), n(avg)),
        "So the average speed is %s km/hr." % n(avg),
    ]
    beats = [
        B("The journey has two parts: %d kilometres at %d kilometres per hour, and %d kilometres at %d. We want the average speed for the whole journey." % (legs[0][0], legs[0][1], legs[1][0], legs[1][1]),
          W("q", story, "given", True)),
        B("What do we work out to get an average speed?",
          ask=ASK(["(%d + %d) ÷ 2" % (legs[0][1], legs[1][1]), "total distance ÷ total time", "%d − %d" % (max(legs[0][1], legs[1][1]), min(legs[0][1], legs[1][1]))], 1,
                  "It is tempting to take the number halfway between the speeds. But more time is spent at the slow speed, so we need the whole distance divided by the whole time.", rot=k)),
        B("Average speed is the whole distance divided by the whole time. The whole distance is %d plus %d, which is %d kilometres." % (legs[0][0], legs[1][0], D),
          W("f", "Average speed = total distance ÷ total time", label=True), W("l1", "%d + %d = %d" % (legs[0][0], legs[1][0], D))),
        B("First part: %d divided by %d is %s hours." % (legs[0][0], legs[0][1], n(F(legs[0][0], legs[0][1]))),
          W("l2", "%d ÷ %d = %s" % (legs[0][0], legs[0][1], n(F(legs[0][0], legs[0][1]))))),
        B("Second part: %d divided by %d is %s hours." % (legs[1][0], legs[1][1], n(F(legs[1][0], legs[1][1]))),
          W("l3", "%d ÷ %d = %s" % (legs[1][0], legs[1][1], n(F(legs[1][0], legs[1][1]))))),
        B("The whole time is %s plus %s, which is %s hours." % (n(F(legs[0][0], legs[0][1])), n(F(legs[1][0], legs[1][1])), n(T)),
          W("l4", "%s + %s = %s" % (n(F(legs[0][0], legs[0][1])), n(F(legs[1][0], legs[1][1])), n(T)))),
        B("Now %d kilometres in %s hours. %d divided by %s is %s, so the average speed is %s kilometres per hour." % (D, n(T), D, n(T), n(avg), n(avg)),
          W("l5", "%d ÷ %s = %s" % (D, n(T), n(avg)), "answer"), MARK("l5", n(avg))),
        B("Check: %s times %s is %d, the whole distance." % (n(avg), n(T), D),
          W("l6", "%s × %s = %d" % (n(avg), n(T), D))),
        B("So for an average speed, never average the speeds. Add up the distances, add up the times, and divide."),
    ]
    return tpl, item(q=q, ans=ans, ans_note="Yes! %d km in %s hours is %s km/hr." % (D, n(T), n(avg)),
                     wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=("avg", tuple(legs)))


def h_meet(rng, k):
    tpl = "ab"[k % 2]
    a = rng.choice([30, 35, 40, 45, 50, 55, 60])
    b = rng.choice([20, 25, 30, 35, 40, 45])
    D = rng.choice(range(60, 451, 5))
    t = F(D, a + b)
    retry_unless((t * 60).denominator == 1 and t * 60 % 15 == 0 and 1 <= t <= 6 and a != b)
    mins = int(t * 60)
    need(a * t + b * t == D, "meeting two ways")
    x, y = rng.choice(TOWNS)
    name1, name2 = "a car", "a bus"
    if tpl == "a":
        start = rng.choice(range(6 * 60, 11 * 60, 15))
        q = "Two towns, %s and %s, are %d km apart. At %s a car leaves %s for %s at %d km/hr, and at the same time a bus leaves %s for %s at %d km/hr. At what time do they meet?" % (
            x, y, D, clock(start), x, y, a, y, x, b, )
        ans = clock(start + mins)
        wrong = []
        if a != b:
            td = F(D, abs(a - b))
            if (td * 60).denominator == 1 and td * 60 < 900:
                wrong.append((clock(start + int(td * 60)), "This uses the difference of the speeds. Coming towards each other, both close the gap, so the speeds add."))
        slip = _decimal_hour_slip(t)
        if slip:
            wrong.append((clock(start + slip), "This reads the decimal part of the hours as minutes. An hour has sixty minutes."))
        ta = F(D, a)
        if (ta * 60).denominator == 1:
            wrong.append((clock(start + int(ta * 60)), "This is when the car alone would reach the other town. The bus is coming to meet it."))
        wrong.append((clock(start + mins + 60), "This counts one hour too many when adding the meeting time on to the start time."))
        last = "So they meet at %s." % ans
        ask_what = "the time they meet"
    else:
        q = "%s and %s are %d km apart. A car leaves %s at %d km/hr towards %s, and at the same time a bus leaves %s at %d km/hr towards %s. How far from %s do they meet?" % (
            x, y, D, x, a, y, y, b, x, x)
        met = a * t
        retry_unless(met.denominator == 1)
        ans = "%s km" % n(met)
        wrong = [("%s km" % n(b * t), "This is how far the bus travels. The question asks how far from %s, where the car started." % x),
                 ("%s km" % n(F(D, 2)), "This assumes they meet halfway. The faster one covers more of the road."),
                 ("%s km" % n(D - a - b), "This is the gap left between them after one hour, not the meeting point.")]
        last = "So they meet %s km from %s." % (n(met), x)
        ask_what = "the meeting place"
    hints = [
        "Coming towards each other, the gap closes at the two speeds added together.",
        "Each hour the gap of %d km shrinks by %d + %d km. Find how long it takes to close it." % (D, a, b),
        "A similar one: 180 km apart, at 50 km/hr and 40 km/hr towards each other, the gap closes 90 km each hour, so they meet after 180 ÷ 90 = 2 hours.",
    ]
    steps = [
        "The gap closes at %d + %d = %d km/hr." % (a, b, a + b),
        "Time to meet = %d ÷ %d = %s%s." % (D, a + b, hrs(t), (", which is " + hm(mins)) if mins % 60 else ""),
    ]
    if tpl == "a":
        steps.append("%s + %s = %s." % (clock(start), hm(mins), clock(start + mins)))
    else:
        steps.append("In that time the car goes %d × %s = %s km." % (a, n(t), n(a * t)))
    steps.append(last)
    beats = [
        B("A car and a bus start at the same time from towns %d kilometres apart and drive towards each other, at %d and %d kilometres per hour. We want %s." % (D, a, b, ask_what),
          W("q", "%d km apart: car %d km/hr, bus %d km/hr, towards each other" % (D, a, b)[:60], "given", True)),
        B("Each hour the car covers %d kilometres and the bus covers %d. By how much does the gap between them shrink each hour?" % (a, b),
          ask=ASK(["%d + %d = %d km" % (a, b, a + b), "%d − %d = %d km" % (max(a, b), min(a, b), abs(a - b)), "%d km" % a], 0,
                  "They drive towards each other, so both of them eat into the gap. It shrinks by the two distances added.", rot=k)),
        B("The gap starts at %d kilometres and shrinks by %d kilometres each hour. %d divided by %d is %s hours." % (D, a + b, D, a + b, n(t)),
          W("l1", "%d + %d = %d" % (a, b, a + b)), W("l2", "%d ÷ %d = %s" % (D, a + b, n(t)))),
    ]
    if tpl == "a":
        if mins % 60:
            beats.append(B("In hours and minutes that is %s." % hm(mins), W("l3", "%s × 60 = %d" % (n(t), mins)),
                           W("l4", "Time to meet = %s" % hm(mins), label=True)))
        beats += [
            B("They set off at %s, so they meet %s later, at %s." % (clock(start).replace(":", " "), hm(mins), clock(start + mins).replace(":", " ")),
              W("l5", "%s + %s = %s" % (clock(start), hm(mins), clock(start + mins)), label=True)),
            B("So they meet at %s." % clock(start + mins).replace(":", " "),
              W("ans", "They meet at %s" % clock(start + mins), "answer", True), MARK("ans", clock(start + mins))),
            B("Check: in %s hours the car goes %s kilometres and the bus %s. Together that is %d kilometres, the whole gap." % (n(t), n(a * t), n(b * t), D),
              W("k1", "%s + %s = %d" % (n(a * t), n(b * t), D))),
        ]
    else:
        beats += [
            B("The car started at %s, so the meeting point is as far from %s as the car has gone: %d times %s, which is %s kilometres." % (x, x, a, n(t), n(a * t)),
              W("l3", "%d × %s = %s" % (a, n(t), n(a * t)))),
            B("So they meet %s kilometres from %s." % (n(a * t), x),
              W("ans", "Meet %s km from %s" % (n(a * t), x), "answer", True), MARK("ans", "%s km" % n(a * t))),
            B("Check: the bus goes %d times %s, which is %s kilometres, and %s plus %s is %d, the whole distance." % (b, n(t), n(b * t), n(a * t), n(b * t), D),
              W("k1", "%d × %s = %s" % (b, n(t), n(b * t))), W("k2", "%s + %s = %d" % (n(a * t), n(b * t), D))),
        ]
    beats.append(B("So when two movers come towards each other, add their speeds to see how fast the gap closes."))
    return tpl, item(q=q, ans=ans, ans_note="Yes! The gap closes %d km every hour, so they meet after %s." % (a + b, hm(mins)),
                     wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=("meet", D, a, b, tpl))


def h_walk_ride(rng, k):
    tpl = "ab"[k % 2]
    name, he, his, him = person(rng)
    w = rng.choice(range(15, 46))
    r = rng.choice(range(5, 26))
    retry_unless(w > r + 4)
    T1 = w + r
    if tpl == "a":
        T2 = 2 * w
        R = 2 * T1 - T2
        need(R == 2 * r, "ride both ways two ways")
        q = "%s walks from home to the library and cycles back, taking %d minutes in all. If %s walks both ways, it takes %d minutes. How long would %s take to cycle both ways?" % (name, T1, he, T2, he)
        ans = "%d minutes" % R
        wrong = [("%d minutes" % (T2 - T1), "This is the time to walk one way less the time to cycle one way, not the cycling both ways."),
                 ("%d minutes" % r, "This is the time to cycle one way only. Double it for both ways."),
                 ("%d minutes" % (T1 - r), "This is the time to walk one way.")]
        steps = [
            "Walking both ways takes %d minutes, so walking one way takes %d ÷ 2 = %d minutes." % (T2, T2, w),
            "Walking one way and cycling back takes %d minutes, so cycling one way takes %d − %d = %d minutes." % (T1, T1, w, r),
            "Cycling both ways takes 2 × %d = %d minutes." % (r, R),
            "So cycling both ways takes %d minutes." % R,
        ]
        hint2 = "Walking one way takes %d ÷ 2 minutes. Take that from %d to find the time to cycle one way." % (T2, T1)
        b1 = "%d ÷ 2 = %d" % (T2, w)
        b2 = "%d − %d = %d" % (T1, w, r)
        b3 = "2 × %d = %d" % (r, R)
        known = ("Walk + cycle: %d minutes" % T1, "Walk both ways: %d minutes" % T2)
    else:
        R = 2 * r
        T2 = 2 * T1 - R
        need(T2 == 2 * w, "walk both ways two ways")
        q = "%s walks to school and takes an auto back, spending %d minutes in all. Going both ways by auto takes %d minutes. How long would %s take to walk both ways?" % (name, T1, R, he)
        ans = "%d minutes" % T2
        wrong = [("%d minutes" % (T1 - R // 2 + R), "This adds the auto time again instead of finding the walking time."),
                 ("%d minutes" % w, "This is the time to walk one way only. Double it for both ways."),
                 ("%d minutes" % (T1 + R), "This adds the two given times together.")]
        steps = [
            "The auto both ways takes %d minutes, so one way by auto takes %d ÷ 2 = %d minutes." % (R, R, r),
            "Walking one way and the auto back take %d minutes, so walking one way takes %d − %d = %d minutes." % (T1, T1, r, w),
            "Walking both ways takes 2 × %d = %d minutes." % (w, T2),
            "So walking both ways takes %d minutes." % T2,
        ]
        hint2 = "One way by auto takes %d ÷ 2 minutes. Take that from %d to find the time to walk one way." % (R, T1)
        b1 = "%d ÷ 2 = %d" % (R, r)
        b2 = "%d − %d = %d" % (T1, r, w)
        b3 = "2 × %d = %d" % (w, T2)
        known = ("Walk + auto: %d minutes" % T1, "Auto both ways: %d minutes" % R)
    hints = [
        "Work out the time for one way of each kind first: one way walking and one way riding.",
        hint2,
        "A similar one: walking both ways takes 40 minutes, so one way is 20 minutes. If walking one way and riding back takes 28 minutes, riding one way takes 8 minutes, and both ways 16 minutes.",
    ]
    ans_num = R if tpl == "a" else T2
    beats = [
        B("We know two trips. One way walking and one way riding takes %d minutes. The other trip, done the same way there and back, takes %d minutes. We want the time for the third kind of trip." % (T1, T2 if tpl == "a" else R),
          W("q1", known[0], "given", True), W("q2", known[1], "given", True)),
        B("The trick is to find the time for one way of each kind. Which one way can we find first?",
          ask=ASK(["the one trip done both ways the same", "the mixed trip", "neither"], 0,
                  "A trip done the same way there and back is two equal halves, so halving it gives one way.", rot=k)),
        B("Halve the trip done the same way both ways.", W("l1", b1)),
        B("Now the mixed trip is one way of each kind. Take away the one way we know.", W("l2", b2)),
        B("Now we know one way of the kind we want. Both ways is double that.", W("l3", b3)),
        B("So the answer is %d minutes." % ans_num,
          W("ans", "Time = %d minutes" % ans_num, "answer", True), MARK("ans", "%d minutes" % ans_num)),
        B("Check: one way walking and one way riding must add up to the mixed trip, %d minutes." % T1,
          W("k1", "%d + %d = %d" % (w, r, T1))),
        B("So split every trip into one way pieces. Then build the trip you want from the pieces."),
    ]
    return tpl, item(q=q, ans=ans, ans_note=("Yes! Cycling one way takes %d − %d = %d minutes, so both ways take %d minutes." % (T1, w, r, R)) if tpl == "a"
                     else ("Yes! Walking one way takes %d − %d = %d minutes, so both ways take %d minutes." % (T1, r, w, T2)),
                     wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=("walkride", w, r, tpl))


def h_catch_up(rng, k):
    tpl = "ab"[k % 2]
    a = rng.choice([30, 36, 40, 45, 48, 50])
    b = rng.choice([45, 50, 54, 60, 64, 72, 75, 80])
    h = rng.choice([1, 2, 3])
    retry_unless(b > a)
    head = a * h
    t = F(head, b - a)
    retry_unless((t * 60).denominator == 1 and t * 60 % 15 == 0 and F(1, 2) <= t <= 6)
    mins = int(t * 60)
    need(b * t == a * (t + h), "catch-up two ways")
    start = rng.choice(range(6 * 60, 10 * 60 + 1, 30))
    B_start = start + 60 * h
    name, he, his, him = person(rng)
    if tpl == "a":
        q = "A goods truck leaves a depot at %s and travels at %d km/hr. %s leaves the same depot at %s on the same road at %d km/hr. At what time will %s catch up with the truck?" % (
            clock(start), a, name, clock(B_start), b, he)
        ans = clock(B_start + mins)
        wrong = []
        ts = F(head, a + b)
        if (ts * 60).denominator == 1:
            wrong.append((clock(B_start + int(ts * 60)), "This adds the speeds. Going the same way, %s gains only the difference of the speeds." % name))
        wrong.append((clock(start + mins), "This counts the catching-up time from when the truck left, not from when %s left." % name))
        slip = _decimal_hour_slip(t)
        if slip:
            wrong.append((clock(B_start + slip), "This reads the decimal part of the hours as minutes. An hour has sixty minutes."))
        wrong.append((clock(B_start + mins + 60), "This counts one hour too many when adding the catching-up time on to the start time."))
        last = "So %s catches up at %s." % (he, ans)
    else:
        q = "A goods truck leaves a depot at %d km/hr. %d hour%s later, %s sets off from the same depot on the same road at %d km/hr. How far from the depot will %s catch up with the truck?" % (
            a, h, "" if h == 1 else "s", name, b, he)
        dist = b * t
        retry_unless(dist.denominator == 1)
        ans = "%s km" % n(dist)
        wrong = [("%d km" % head, "This is only the truck's head start. %s still has to catch up." % name),
                 ("%s km" % n(a * t), "This is how far the truck goes after %s sets off. Add its head start." % name),
                 ("%s km" % n(dist + head), "This adds the head start on again. The catch-up point is as far as %s has gone." % name)]
        last = "So %s catches up %s km from the depot." % (he, n(dist))
    hints = [
        "When %s sets off, the truck already has a head start. %s gains on it at the difference of the speeds." % (name, cap(he)),
        "Head start = %d × %d km. Each hour %s gains %d − %d km." % (a, h, he, b, a),
        "A similar one: a cart at 20 km/hr has a 2 hour start, so it is 40 km ahead. A car at 60 km/hr gains 40 km each hour, so it catches up in 40 ÷ 40 = 1 hour.",
    ]
    steps = [
        "The truck's head start = %d × %d = %d km." % (a, h, head),
        "%s gains %d − %d = %d km every hour." % (name, b, a, b - a),
        "Time to catch up = %d ÷ %d = %s%s." % (head, b - a, hrs(t), (", which is " + hm(mins)) if mins % 60 else ""),
    ]
    if tpl == "a":
        steps.append("%s + %s = %s. %s" % (clock(B_start), hm(mins), clock(B_start + mins), last))
    else:
        steps.append("%s goes %d × %s = %s km in that time. %s" % (name, b, n(t), n(b * t), last))
    beats = [
        B("A truck at %d kilometres per hour has a start of %d hour%s. %s follows the same way at %d kilometres per hour. We want where or when %s catches up." % (a, h, "" if h == 1 else "s", name, b, he),
          W("q1", "Truck %d km/hr." % a, "given", True),
          W("q2", "%s starts %d hour%s later at %d km/hr." % (name, h, "" if h == 1 else "s", b), "given", True)),
        B("When %s sets off, how far ahead is the truck?" % name,
          ask=ASK(["%d km" % head, "%d km" % a, "%d km" % (b - a)], 0,
                  "The truck has been going for %d hour%s at %d kilometres per hour." % (h, "" if h == 1 else "s", a), rot=k)),
        B("%d times %d is %d kilometres of head start." % (a, h, head), W("l1", "%d × %d = %d" % (a, h, head))),
        B("Both go the same way, so each hour %s gains the difference: %d minus %d is %d kilometres." % (name, b, a, b - a),
          W("l2", "%d − %d = %d" % (b, a, b - a))),
        B("To close %d kilometres at %d each hour takes %d divided by %d, which is %s hours." % (head, b - a, head, b - a, n(t)),
          W("l3", "%d ÷ %d = %s" % (head, b - a, n(t)))),
    ]
    if tpl == "a":
        beats += [
            B("That is %s after %s set off at %s." % (hm(mins), name, clock(B_start).replace(":", " ")),
              W("l4", "%s + %s = %s" % (clock(B_start), hm(mins), clock(B_start + mins)), label=True)),
            B("So %s catches the truck at %s." % (he, clock(B_start + mins).replace(":", " ")),
              W("ans", "Catches up at %s" % clock(B_start + mins), "answer", True), MARK("ans", clock(B_start + mins))),
        ]
    else:
        beats += [
            B("In %s hours %s goes %d times %s, which is %s kilometres." % (n(t), name, b, n(t), n(b * t)),
              W("l4", "%d × %s = %s" % (b, n(t), n(b * t)))),
            B("So %s catches up %s kilometres from the depot." % (he, n(b * t)),
              W("ans", "Catches up %s km from the depot" % n(b * t), "answer", True), MARK("ans", "%s km" % n(b * t))),
        ]
    beats += [
        B("Check: by then the truck has gone for %s hours in all, and %d times that is %s kilometres too." % (n(t + h), a, n(a * (t + h))),
          W("k1", "%d × %s = %s" % (a, n(t + h), n(a * (t + h))))),
        B("So for catching up: find the head start, then divide it by the difference of the speeds."),
    ]
    return tpl, item(q=q, ans=ans, ans_note="Yes! The %d km head start closes at %d km/hr, taking %s." % (head, b - a, hm(mins)),
                     wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=("catch", a, b, h, tpl))


def h_laps(rng, k):
    tpl = "ab"[k % 2]
    name, he, his, him = person(rng)
    if tpl == "a":
        T = rng.choice([200, 300, 400])
        p = rng.choice([x for x in (50, 100, 150, 200) if x < T])
        s1, s2 = rng.choice([(4, 5), (5, 4), (4, 6), (5, 8), (8, 5), (2, 4), (4, 2), (5, 10)])
        rounds = rng.choice([2, 3, 4, 5, 6])
        t1, t2 = F(p, s1), F(T - p, s2)
        retry_unless(t1.denominator == 1 and t2.denominator == 1)
        per = t1 + t2
        total = per * rounds
        retry_unless(60 < total <= 1800 and total % 60 != 0)
        need(total == rounds * p / F(s1) + rounds * (T - p) / F(s2), "laps two ways")
        q = "%s runs %d rounds of a %d m track. In each round %s runs the first %d m at %d m/s and the rest at %d m/s. How long does %s take for all the rounds?" % (
            name, rounds, T, he, p, s1, s2, he)
        parts = [(p, s1), (T - p, s2)]
        unit_word = "round"
        story = "%d rounds of %d m: %d m at %d m/s, rest at %d m/s" % (rounds, T, p, s1, s2)
    else:
        T = rng.choice([25, 50])
        s1, s2 = rng.choice([(F(5, 4), 1), (1, F(5, 4)), (F(5, 2), 2), (2, F(5, 2)), (F(1, 2), 1), (1, F(1, 2))])
        rounds = rng.choice([2, 3, 4, 6])
        t1, t2 = F(T) / s1, F(T) / s2
        retry_unless(t1.denominator == 1 and t2.denominator == 1)
        per = t1 + t2
        total = per * rounds
        retry_unless(60 < total <= 1800 and total % 60 != 0)
        need(total == rounds * 2 * T / (2 * s1 * s2 / (s1 + s2)), "lengths two ways")
        q = "%s swims %d times across and back in a %d m pool. %s swims across at %s m/s and back at %s m/s. How long does %s take in all?" % (
            name, rounds, T, cap(he), n(s1), n(s2), he)
        parts = [(T, s1), (T, s2)]
        unit_word = "there and back"
        story = "%d times across and back, %d m pool" % (rounds, T)
        p = T
    ans = ms(total)
    wrong = [(ms(per), "This is the time for one %s only. Multiply by the number of times." % unit_word)]
    avg = F(s1 + s2, 2)
    wt = F(sum(x for x, _ in parts)) / avg * rounds
    if wt.denominator == 1 and wt != total:
        wrong.append((ms(wt), "This averages the two speeds. Work out the time for each part at its own speed."))
    one = F(sum(x for x, _ in parts)) / F(s1) * rounds
    if one.denominator == 1 and one != total:
        wrong.append((ms(one), "This uses the first speed for the whole distance."))
    two = F(sum(x for x, _ in parts)) / F(s2) * rounds
    if two.denominator == 1 and two != total:
        wrong.append((ms(two), "This uses the second speed for the whole distance."))
    hints = [
        "Find the time for each part of one %s at its own speed, then add them." % unit_word,
        "One part takes %s ÷ %s seconds and the other %s ÷ %s seconds. Then multiply by %d." % (n(parts[0][0]), n(parts[0][1]), n(parts[1][0]), n(parts[1][1]), rounds),
        "A similar one: 100 m at 5 m/s takes 20 seconds and 100 m at 4 m/s takes 25 seconds, so one round is 45 seconds and 4 rounds take 180 seconds, which is 3 minutes.",
    ]
    steps = [
        "Time for the first part = %s ÷ %s = %s seconds; for the second part = %s ÷ %s = %s seconds." % (n(parts[0][0]), n(parts[0][1]), n(t1), n(parts[1][0]), n(parts[1][1]), n(t2)),
        "One %s takes %s + %s = %s seconds." % (unit_word, n(t1), n(t2), n(per)),
        "All of it takes %s × %d = %s seconds, which is %s." % (n(per), rounds, n(total), ms(total)),
        "So the total time is %s." % ms(total),
    ]
    beats = [
        B("%s does the same trip %d times. Each time there are two parts at two different speeds. We want the total time." % (name, rounds),
          W("q", story[:60], "given", True)),
        B("What is a good first step?",
          ask=ASK(["time for each part of one trip", "average the two speeds", "multiply the speeds"], 0,
                  "Each part is covered at its own speed, so each part has its own time. Find those first, then add.", rot=k)),
        B("First part: %s divided by %s is %s seconds." % (n(parts[0][0]), n(parts[0][1]), n(t1)),
          W("l1", "%s ÷ %s = %s" % (n(parts[0][0]), n(parts[0][1]), n(t1)))),
        B("Second part: %s divided by %s is %s seconds." % (n(parts[1][0]), n(parts[1][1]), n(t2)),
          W("l2", "%s ÷ %s = %s" % (n(parts[1][0]), n(parts[1][1]), n(t2)))),
        B("One trip takes %s plus %s, which is %s seconds." % (n(t1), n(t2), n(per)),
          W("l3", "%s + %s = %s" % (n(t1), n(t2), n(per)))),
        B("%d trips take %d times %s, which is %s seconds." % (rounds, rounds, n(per), n(total)),
          W("l4", "%d × %s = %s" % (rounds, n(per), n(total)))),
        B("60 seconds make a minute. %s seconds is %s." % (n(total), ms(total)),
          W("l0", "1 minute = 60 seconds", label=True), W("l5", "%s seconds = %s" % (n(total), ms(total)), label=True)),
        B("So the total time is %s." % ms(total),
          W("ans", "Total time = %s" % ms(total), "answer", True), MARK("ans", ms(total))),
        B("The trap is to average the two speeds. The slower part takes longer, so it must be timed on its own."),
    ]
    return tpl, item(q=q, ans=ans, ans_note=("Yes! One round takes %s seconds, and %d rounds take %s." if tpl == "a" else
                               "Yes! One trip across and back takes %s seconds, and %d trips take %s.") % (n(per), rounds, ms(total)),
                     wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=("laps", tuple(parts), rounds))


def h_ms_clock(rng, k):
    tpl = "ab"[k % 2]
    if tpl == "a":
        s = rng.choice([F(25, 2), 15, F(35, 2), 20, F(45, 2), 25, 30])
        vehicle, verb = rng.choice([("train", "departs from"), ("express train", "leaves")])
    else:
        s = rng.choice([150, F(375, 2), 200, F(425, 2), 225, 250])
        vehicle, verb = ("aeroplane", "takes off from")
    D = rng.choice([75, 90, 105, 120, 135, 150, 165, 180, 195, 210])
    km = s * F(36, 10) * F(D, 60)
    retry_unless((km * 10).denominator == 1)
    dep = rng.choice(range(5 * 60 + 5, 21 * 60, 5))
    retry_unless(dep % 60 not in (0,))
    arr = dep + D
    retry_unless(arr < 24 * 60)
    need(s * D * 60 / 1000 == km, "m/s over clock two ways")
    a, b = rng.choice(TOWNS)
    q = "%s %s %s at %s and reaches %s at %s the same day. If its speed is %s m/s, how far is %s from %s?" % (cap(a_an(vehicle)), verb, a, clock(dep), b, clock(arr), n(s), b, a)
    ans = "%s km" % n(km)
    kmh = s * F(18, 5)
    wrong = []
    H, M = divmod(D, 60)
    dec = F(H) + F(M, 100)
    if dec != F(D, 60):
        wrong.append(("%s km" % n(kmh * dec), "This writes the journey time as a decimal with the minutes after the point. An hour has sixty minutes."))
    wrong.append(("%s km" % n(s * 60 * D / 1000), "This multiplies by sixty only once, so it treats the speed as metres per minute."))
    wrong.append(("%s km" % n(kmh * (F(D, 60) + 1)), "This counts one hour too many in the journey time."))
    wrong.append(("%s km" % n(kmh * max(F(D, 60) - 1, F(1, 2))), "This counts one hour too few in the journey time."))
    hints = [
        "First find the journey time by counting on from %s to %s. Then change the speed into km/hr." % (clock(dep), clock(arr)),
        "%s m/s is %s × 18 ÷ 5 km/hr. Distance = speed × time." % (n(s), n(s)),
        "A similar one: 10 m/s is 36 km/hr. From 7:30 pm to 9:00 pm is 1.5 hours, so the distance is 36 × 1.5 = 54 km.",
    ]
    steps = [
        "From %s to %s is %s, which is %s hours." % (clock(dep), clock(arr), hm(D), n(F(D, 60))),
        "Speed = %s × 18 ÷ 5 = %s km/hr." % (n(s), n(kmh)),
        "Distance = %s × %s = %s km." % (n(kmh), n(F(D, 60)), n(km)),
        "So the distance is %s km." % n(km),
    ]
    first, hours, last = _count_on(dep, arr)
    cl = []
    if first and last:
        cl.append(W("c1", "%d + %d = %d" % (first, last, first + last)))
    cl.append(W("c2", "Journey time = %s" % hm(D), label=True))
    beats = [
        B("The %s leaves at %s and arrives at %s. Its speed is %s metres per second. How far apart are the two places?" % (vehicle, clock(dep).replace(":", " "), clock(arr).replace(":", " "), n(s)),
          W("q1", "Leaves %s, arrives %s" % (clock(dep), clock(arr)), "given", True),
          W("q2", "Speed %s m/s. Distance = ? km" % n(s), "given", True)),
        B("First, the journey time. Count on: to the next o'clock, through the whole hours, then the last few minutes. How long is it?",
          ask=ASK([hm(D), hm(D + 60), hm(D + 30)], 0, "Jump to the next full hour first, then count whole hours, then add the minutes at the end.", rot=k)),
        B("The jumps come to %s." % hm(D), *cl),
        B("The speed is in metres per second, but the time is in hours and minutes. Let's find how far it goes in one hour. 1 hour is 3600 seconds.",
          W("c3", "60 × 60 = 3600"), W("c4", "%s × 3600 = %s" % (n(s), n(s * 3600)))),
        B("%s metres is %s kilometres, because 1000 metres make 1 kilometre. So the speed is %s kilometres per hour." % (n(s * 3600), n(kmh), n(kmh)),
          W("f", "1 km = 1000 m", label=True), W("c5", "%s ÷ 1000 = %s" % (n(s * 3600), n(kmh))),
          W("c6", "%s m/s = %s km/hr" % (n(s), n(kmh)), label=True)),
        B("%s is %s hours. Now the units match: %s times %s is %s." % (hm(D), n(F(D, 60)), n(kmh), n(F(D, 60)), n(km)),
          W("d1", "%s × %s = %s" % (n(kmh), n(F(D, 60)), n(km)))),
        B("So the distance is %s kilometres." % n(km),
          W("ans", "Distance = %s km" % n(km), "answer", True), MARK("ans", "%s km" % n(km))),
        B("Check: %s kilometres in %s hours is %s kilometres each hour, the speed we found." % (n(km), n(F(D, 60)), n(kmh)),
          W("chk", "%s ÷ %s = %s" % (n(km), n(F(D, 60)), n(kmh)))),
        B("So count on to find the time, make the speed and the time use the same units, then multiply."),
    ]
    return tpl, item(q=q, ans=ans, ans_note="Yes! %s m/s is %s km/hr, and for %s that is %s km." % (n(s), n(kmh), hm(D), n(km)),
                     wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=("msclock", s, D, dep))


# (type id, difficulty, how many, function)
TYPES = [
    ("kmh-to-ms", "Medium", 8, m_kmh_to_ms),
    ("ms-to-kmh", "Medium", 7, m_ms_to_kmh),
    ("distance-in-minutes", "Medium", 8, m_dist_short_time),
    ("time-in-minutes", "Medium", 8, m_time_unit),
    ("train-passes-pole", "Medium", 8, m_train_pole),
    ("rate-scale-up", "Medium", 7, m_rate_scale),
    ("clock-journey", "Medium", 7, m_clock_journey),
    ("return-journey", "Medium", 7, m_return_journey),
    ("train-platform", "Hard", 5, h_train_platform),
    ("trains-opposite", "Hard", 5, h_trains_opposite),
    ("overtaking", "Hard", 4, h_overtake),
    ("average-speed", "Hard", 5, h_avg_speed),
    ("meeting", "Hard", 5, h_meet),
    ("walk-and-ride", "Hard", 4, h_walk_ride),
    ("catch-up", "Hard", 4, h_catch_up),
    ("laps-two-speeds", "Hard", 4, h_laps),
    ("clock-and-m-per-s", "Hard", 4, h_ms_clock),
]
