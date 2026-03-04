from collections import Counter

U64_MASK = (1 << 64) - 1

def hamming64(a: int, b: int) -> int:
    return ((a ^ b) & U64_MASK).bit_count()

def longest_run(matches: list[bool]) -> int:
    best = cur = 0
    for m in matches:
        if m:
            cur += 1
            best = max(best, cur)
        else:
            cur = 0
    return best

def align_match(trip: list[int], claim: list[int], threshold: int = 10, topk: int = 20):
    N, M = len(trip), len(claim)
    if M == 0 or N == 0:
        return None

    # Anchor voting (adaptive for small videos)
    step = 5 if M >= 25 else 1
    anchors = list(range(0, M, step))
    votes = Counter()

    for a in anchors:
        hv = claim[a]
        for i, hc in enumerate(trip):
            if hamming64(hc, hv) <= threshold:
                votes[i - a] += 1

    candidate_offsets = [off for off, _ in votes.most_common(topk)]
    if not candidate_offsets:
        candidate_offsets = [0]

    best = None

    for off in candidate_offsets:
        # Compute overlap of claim indices j where trip index (off+j) is valid
        start_j = max(0, -off)
        end_j = min(M, N - off)
        if end_j <= start_j:
            continue

        match_flags = []
        mcount = 0
        total = 0
        dists = []

        for j in range(start_j, end_j):
            dist = hamming64(trip[off + j], claim[j])
            dists.append(dist)
            ok = dist <= threshold
            match_flags.append(ok)
            mcount += 1 if ok else 0
            total += 1

        score = mcount / max(1, total)
        maxrun = longest_run(match_flags)

        cand = {
            "offset": off,
            "score": score,
            "max_run": maxrun,
            "compared": total,
            "distances": dists,
            "range_j": (start_j, end_j),
        }

        if best is None or cand["score"] > best["score"] or (cand["score"] == best["score"] and cand["max_run"] > best["max_run"]):
            best = cand

    return best

def verdict_from(best, M: int):
    if best is None:
        return "rejected", ["NO_MATCH"]

    # allow short clips
    min_run = max(3, int(0.30 * M))
    min_score = 0.75 if M >= 10 else 0.90

    score = best["score"]
    maxrun = best["max_run"]

    if score >= min_score and maxrun >= min_run:
        return "verified", []
    if score >= 0.50:
        return "suspicious", ["LOW_CONFIDENCE"]
    return "rejected", ["LOW_SCORE"]