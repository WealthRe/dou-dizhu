DOUBLE_VALUE = {"none": 1, "double": 2, "super_double": 4}


def calculate_settlement(payload: dict, balance_before: int) -> dict:
    base_beans = 100
    rob_multiplier = 2 ** int(payload["robCount"])
    doubling = payload["doubling"]
    doubling_multiplier = DOUBLE_VALUE[doubling["human"]] * DOUBLE_VALUE[doubling["leftAi"]] * DOUBLE_VALUE[doubling["rightAi"]]
    explosive_multiplier = 2 ** (int(payload.get("bombCount", 0)) + int(payload.get("rocketCount", 0)))
    spring_multiplier = 1 if payload.get("springType") == "none" else 2
    raw_multiplier = rob_multiplier * doubling_multiplier * explosive_multiplier * spring_multiplier
    capped_multiplier = min(raw_multiplier, 1024)
    role_multiplier = 2 if payload["userRole"] == "landlord" else 1
    unsigned = base_beans * role_multiplier * capped_multiplier
    theoretical_delta = unsigned if payload["result"] == "win" else -unsigned
    actual_delta = theoretical_delta if theoretical_delta >= 0 else -min(balance_before, abs(theoretical_delta))
    return {
        "baseBeans": base_beans,
        "rawMultiplier": raw_multiplier,
        "cappedMultiplier": capped_multiplier,
        "theoreticalDelta": theoretical_delta,
        "actualDelta": actual_delta,
        "balanceBefore": balance_before,
        "balanceAfter": max(0, balance_before + actual_delta),
    }
