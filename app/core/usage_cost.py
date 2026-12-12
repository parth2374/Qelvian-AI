"""
Estimated cost of an agent stage, shown in AI Team.

You run on free Gemini models, so nothing is really billed. These numbers
are what the same usage WOULD cost at Gemini's public list prices, so the
spend and credits in AI Team behave like a real paid product. Adjust the
table below whenever prices change.
"""

# USD per 1,000,000 tokens as (input, output). Matched by substring against
# the model name, first match wins (so "flash-lite" is checked before "flash").
PRICE_TABLE = [
    ("flash-lite", (0.10, 0.40)),
    ("flash", (0.30, 2.50)),
    ("pro", (1.25, 10.00)),
]

DEFAULT_PRICE = (0.30, 2.50)

# Used only when a stage reports no token counts at all.
FALLBACK_CENTS_PER_MINUTE = 2.0


def price_for(model):
    name = (model or "").lower()

    for key, price in PRICE_TABLE:
        if key in name:
            return price

    return DEFAULT_PRICE


def estimate_cost_cents(
    model,
    prompt_tokens: int = 0,
    completion_tokens: int = 0,
    duration_seconds: float = 0.0,
) -> float:
    """Cost in cents (can be a fraction of a cent)."""
    if prompt_tokens or completion_tokens:
        input_price, output_price = price_for(model)

        dollars = (
            prompt_tokens * input_price + completion_tokens * output_price
        ) / 1_000_000

        return round(dollars * 100, 4)

    return round(max(duration_seconds, 0.0) / 60 * FALLBACK_CENTS_PER_MINUTE, 4)


def _field(source, name) -> int:
    if source is None:
        return 0

    value = source.get(name) if isinstance(source, dict) else getattr(source, name, 0)

    if isinstance(value, bool) or not isinstance(value, (int, float)):
        return 0

    return int(value)


def _safe_attr(obj, name):
    try:
        return getattr(obj, name, None)
    except Exception:
        return None


def read_token_usage(crew, result) -> dict:
    """
    Reads token counts from CrewAI after a stage ran. Returns {} when the
    installed CrewAI version does not expose them (cost then falls back to
    stage duration).
    """
    for source in (
        _safe_attr(result, "token_usage"),
        _safe_attr(crew, "usage_metrics"),
    ):
        prompt = _field(source, "prompt_tokens")
        completion = _field(source, "completion_tokens")
        total = _field(source, "total_tokens")

        if prompt or completion or total:
            if not (prompt or completion):
                prompt = total  # split unknown: treat all as input

            return {
                "prompt_tokens": prompt,
                "completion_tokens": completion,
                "total_tokens": total or prompt + completion,
                "requests": _field(source, "successful_requests"),
            }

    return {}