"""A tiny expression tree for the g4b generators: print an expression with letters, put numbers in,
list its single steps in BODMAS order, and work out what the usual slips give.

Nodes: ("num", n) | ("var", letter) | ("op", sign, left, right) | ("br", node)  (brackets as printed)
Signs: "+", "−", "×", "÷". A number times a letter prints as "5p" with letters and "5 × 7" with numbers.
"""
from fractions import Fraction as F

RANK = {"+": 1, "−": 1, "×": 2, "÷": 2}


def num(n):
    return ("num", n)


def var(v):
    return ("var", v)


def op(sign, a, b):
    return ("op", sign, a, b)


def br(a):
    return ("br", a)


def coef(n, v):
    return op("×", num(n), var(v))


def _implicit(node):
    return node[0] == "op" and node[1] == "×" and node[2][0] == "num" and node[3][0] == "var"


def letters(node):
    k = node[0]
    if k == "num":
        return str(node[1])
    if k == "var":
        return node[1]
    if k == "br":
        return "(%s)" % letters(node[1])
    if _implicit(node):
        return "%d%s" % (node[2][1], node[3][1]) if node[2][1] != 1 else node[3][1]
    return "%s %s %s" % (letters(node[2]), node[1], letters(node[3]))


def numbers(node, vals):
    k = node[0]
    if k == "num":
        return str(node[1])
    if k == "var":
        return str(vals[node[1]])
    if k == "br":
        return "(%s)" % numbers(node[1], vals)
    return "%s %s %s" % (numbers(node[2], vals), node[1], numbers(node[3], vals))


def value(node, vals, slip=None):
    """Exact value. slip: 'join' reads 5p as the digits 5 and 7 side by side; 'plus' reads 5p as 5 + 7."""
    k = node[0]
    if k == "num":
        return F(node[1])
    if k == "var":
        return F(vals[node[1]])
    if k == "br":
        return value(node[1], vals, slip)
    if _implicit(node) and slip == "join":
        return F(int("%d%d" % (node[2][1], vals[node[3][1]])))
    if _implicit(node) and slip == "plus":
        return F(node[2][1] + vals[node[3][1]])
    a, b = value(node[2], vals, slip), value(node[3], vals, slip)
    s = node[1]
    if s == "+":
        return a + b
    if s == "−":
        return a - b
    if s == "×":
        return a * b
    return a / b


def steps(node, vals):
    """Single steps "a op b = c", in the order BODMAS does them (post-order)."""
    out = []

    def walk(n):
        k = n[0]
        if k == "num":
            return F(n[1])
        if k == "var":
            return F(vals[n[1]])
        if k == "br":
            return walk(n[1])
        a = walk(n[2])
        b = walk(n[3])
        s = n[1]
        c = {"+": a + b, "−": a - b, "×": a * b, "÷": a / b if b else None}[s]
        out.append((a, s, b, c))
        return c
    walk(node)
    return out


def left_to_right(text_numbers):
    """What a child gets by working the printed numbers strictly left to right (no BODMAS, brackets ignored)."""
    toks = text_numbers.replace("(", " ").replace(")", " ").split()
    v = F(toks[0])
    i = 1
    while i < len(toks):
        s, b = toks[i], F(toks[i + 1])
        v = {"+": v + b, "−": v - b, "×": v * b, "÷": v / b}[s]
        i += 2
    return v


def ops_count(node):
    k = node[0]
    if k in ("num", "var"):
        return 0
    if k == "br":
        return ops_count(node[1])
    return 1 + ops_count(node[2]) + ops_count(node[3])


def negative_inside(node, vals):
    return any(c < 0 for _, _, _, c in steps(node, vals))


def fmtq(v):
    return str(v.numerator) if v.denominator == 1 else "%d/%d" % (v.numerator, v.denominator)


def step_text(st):
    a, s, b, c = st
    return "%s %s %s = %s" % (fmtq(a), s, fmtq(b), fmtq(c))
