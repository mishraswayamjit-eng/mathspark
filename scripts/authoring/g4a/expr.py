"""A small BODMAS engine for the authoring pass: parse, evaluate exactly, and list the steps.

Expressions use the printed signs: + − × ÷ and brackets ( ) [ ] { }. Numbers are whole.
`steps(expr)` returns the reduction a teacher would write: innermost bracket first; inside it,
× and ÷ from the left, then + and − from the left; each step is (the little sum, its value,
the whole expression after it). Every value is a Fraction; callers assert whole numbers.
`value(expr, rule)` also evaluates with the slips children make, for wrong choices:
  'bodmas'   the right order
  'ltr'      strictly left to right (brackets still first)
  'addfirst' + and − before × and ÷
  'nobrackets' the brackets ignored
  'mdas'     every × before any ÷, then every + before any − (brackets still first)
"""
import re
from fractions import Fraction as F

OPEN = {"(": ")", "[": "]", "{": "}"}
CLOSE = set(OPEN.values())
OPS = {"+", "−", "×", "÷"}


def tokens(expr):
    out = []
    for m in re.finditer(r"\d+|[+−×÷()\[\]{}]", expr):
        t = m.group(0)
        out.append(F(int(t)) if t.isdigit() else t)
    return out


def render(toks):
    s = ""
    for i, t in enumerate(toks):
        if isinstance(t, F):
            piece = str(t.numerator) if t.denominator == 1 else "%d/%d" % (t.numerator, t.denominator)
        else:
            piece = t
        if i == 0:
            s = piece
        elif piece in CLOSE or (i > 0 and toks[i - 1] in OPEN):
            s += piece
        else:
            s += " " + piece
    return s


def _apply(a, op, b):
    if op == "+":
        return a + b
    if op == "−":
        return a - b
    if op == "×":
        return a * b
    if b == 0:
        raise ZeroDivisionError
    return a / b


def _flat_step(seg, rule):
    """One step inside a bracket-free list [n, op, n, op, n...]: index of the op to do."""
    ops = [(i, seg[i]) for i in range(1, len(seg), 2)]
    if rule == "ltr":
        return ops[0][0]
    if rule == "mdas":
        for sign in ("×", "÷", "+", "−"):
            first = [i for i, o in ops if o == sign]
            if first:
                return first[0]
    if rule == "addfirst":
        first = [i for i, o in ops if o in ("+", "−")]
    else:
        first = [i for i, o in ops if o in ("×", "÷")]
    return first[0] if first else ops[0][0]


def steps(expr, rule="bodmas"):
    """[(little sum text, value, whole expression after)], and the final value."""
    toks = tokens(expr)
    if rule == "nobrackets":
        toks = [t for t in toks if not (isinstance(t, str) and (t in OPEN or t in CLOSE))]
        rule = "bodmas"
    out = []
    while len(toks) > 1:
        # Innermost bracket: the last opening bracket before the first closing one.
        close = next((i for i, t in enumerate(toks) if isinstance(t, str) and t in CLOSE), None)
        if close is not None:
            open_ = max(i for i in range(close) if isinstance(toks[i], str) and toks[i] in OPEN)
            lo, hi = open_ + 1, close
        else:
            lo, hi = 0, len(toks)
        seg = toks[lo:hi]
        if len(seg) == 1:
            # A bracket round one number: drop the brackets.
            toks = toks[:lo - 1] + seg + toks[hi + 1:]
            continue
        k = _flat_step(seg, rule)
        a, op, b = seg[k - 1], seg[k], seg[k + 1]
        v = _apply(a, op, b)
        little = "%s %s %s" % (render([a]), op, render([b]))
        seg2 = seg[:k - 1] + [v] + seg[k + 2:]
        toks = toks[:lo] + seg2 + toks[hi:]
        # Drop a bracket that now holds one number.
        if close is not None and len(seg2) == 1:
            toks = toks[:lo - 1] + seg2 + toks[lo + 1 + 1:]
        out.append((little, v, render(toks)))
    return out, toks[0]


def value(expr, rule="bodmas"):
    return steps(expr, rule)[1]


def whole_steps(expr):
    """The BODMAS steps, asserting every value on the way is a whole number, not below 0."""
    st, v = steps(expr)
    for little, val, _ in st:
        assert val.denominator == 1 and val >= 0, (expr, little, val)
    assert v == eval_python(expr), expr
    return st, int(v)


def eval_python(expr):
    """A second, independent evaluation: Python's own precedence on the same text."""
    s = expr.replace("×", "*").replace("÷", "/").replace("−", "-").replace("[", "(").replace("]", ")").replace("{", "(").replace("}", ")")
    s = re.sub(r"(\d+)", r"F(\1)", s)
    return eval(s, {"F": F, "__builtins__": {}})


def slip(expr, rule):
    """The value a slip gives, or None when it is not a whole number of at least 0."""
    try:
        st, v = steps(expr, rule)
    except ZeroDivisionError:
        return None
    for _, val, _ in st:
        if val.denominator != 1 or val < 0:
            return None
    return int(v)
