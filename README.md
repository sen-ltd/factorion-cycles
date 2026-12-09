# Factorions and their cycles, every one

**145 = 1! + 4! + 5!.** Write a number in base *b*, add up the factorials of its digits, and you get a new number:
SFD_b(x). A number that maps to itself is a **factorion**; numbers that come back after a few rounds form a
**cycle** (169 → 363601 → 1454 → 169 in base 10). Every base has only finitely many of both.

This repo finds **every cycle of SFD_b in bases 2 to 20** and **every factorion in bases 2 to 38**, runs the same
census in the browser, and rechecks the published tables in OEIS and Wikipedia. Wikipedia's table says base 9 has
no cycles; it has one, of 15 numbers, through 308₉ (251 in decimal).

![screenshot](assets/screenshot.png)

Demo: https://sen.ltd/portfolio/factorion-cycles/

## The page

- **Follow a number**: any size, any base from 2 to 36. Shows the digit factorials, the sum, and the whole orbit
  until it repeats: a factorion, a cycle, or the way into one. `#<base>:<digits>` in the URL picks the number.
- **Every cycle in one base**: each cycle drawn as a ring of its numbers, factorions as gold dots. Hover a dot for
  its value and where it goes; click it to follow it.
- **Numbers on a cycle, by base**: how many numbers sit on a cycle in each base, on a log scale.
- **Run the census here**: the same census code in a Web Worker, for bases up to 16, compared with the stored result.
- **All bases** and **published tables, rechecked**: the tables below.

## How the census works

Every cycle lives below b^D, where D is the largest digit count with D·(b−1)! ≥ b^(D−1): a number with more digits
always maps to something smaller, so the largest number on a cycle, whose predecessor maps *up* to it, has a
predecessor with at most D digits. For base 20 that is 20^15 ≈ 3.3 × 10^19 numbers, far too many to walk.

SFD_b only sees the **multiset** of digits, and 0! = 1! = 1, so 0s and 1s can share one class. The census walks
multisets instead: how many copies of b−1, b−2, …, 2, and how many 0s-or-1s, at most D digits in all. That is
C(D + b − 1, b − 1) − 1 multisets, 1,855,967,519 for base 20, 18 billion times fewer than the numbers.

Each multiset gives one value y, the image of every number with those digits. A number on a cycle is the image of
its predecessor, which is also on the cycle, so every number on a cycle is one of these values. From each y the
census follows SFD_b while the values stay above y:

- coming back to y means **y is the smallest number of a cycle**: record it;
- dropping below y means it is not (if y is on a cycle, its cycle's minimum is found from another multiset);
- an orbit that enters a cycle that stays above y never comes back; Brent's cycle detection stops it.

Values are kept as a few limbs below 2^31 each (exact in doubles), so the hot loop has no BigInt. The tree is split
into tasks by the counts of the largest digits and run on a `worker_threads` pool (`tools/census.mts`).

Most walks stop after one or two steps: a typical value has a typical image, and half the time it is smaller. The
expensive ones start at **small** values, which have few numbers below them to fall to. In base 20 the single task
holding the multisets made only of digits 0 to 12 took 7.0 billion of the 14.7 billion steps and 28 of the 145
CPU-minutes, and set the wall time.

### Factorions only, up to base 38

Past base 20 the multiset count grows about 3× per base, so a second search (`src/fixed.ts`, `tools/fixed.mts`)
looks for fixed points only. For each length n it chooses the digit counts from b−1 down; the r digits still open
are smaller than the current one, so the final sum lies in [P + r, P + r·(d−1)!]. The leading digits that the two
ends share must be in the multiset; if they ask for more copies of a digit than were chosen, the subtree is cut.
Small digits seen in that shared prefix are folded into the bounds and the prefix is read again (about 3× fewer
nodes). At the bottom only 0s and 1s are left, so the sum is exact. Both searches give the same factorions in bases
2–20.

## Results

### Every cycle, bases 2–20

D is the largest digit count a number on a cycle can have. CPU time is summed over the tasks on a machine shared with other work; the whole census took 28 minutes of wall time on 11 worker threads.

| base | D | multisets walked | CPU time | nontrivial factorions (in base b) | cycle lengths | numbers on cycles |
|---:|---:|---:|---:|---|---|---:|
| 2 | 2 | 2 | 0.0 s | — | — | 2 |
| 3 | 2 | 5 | 0.0 s | — | — | 2 |
| 4 | 3 | 19 | 0.0 s | 13 | 2 | 5 |
| 5 | 3 | 34 | 0.0 s | 144 | — | 3 |
| 6 | 4 | 125 | 0.0 s | 41, 42 | — | 4 |
| 7 | 5 | 461 | 0.0 s | — | 6 | 8 |
| 8 | 5 | 791 | 0.0 s | — | 4, 2 | 8 |
| 9 | 6 | 3,002 | 0.0 s | 62558 | 15 | 18 |
| 10 | 7 | 11,439 | 0.0 s | 145, 40585 | 3, 2, 2 | 11 |
| 11 | 8 | 43,757 | 0.0 s | 24, 44, 28453 | 2, 41, 7, 16 | 71 |
| 12 | 8 | 75,581 | 0.1 s | — | 45, 8, 9, 2 | 66 |
| 13 | 9 | 293,929 | 0.5 s | 83790C5B | 19, 91, 12 | 125 |
| 14 | 10 | 1,144,065 | 1.9 s | 8B0DD409C | 49, 240, 141, 7, 3, 17, 2 | 462 |
| 15 | 11 | 4,457,399 | 7.3 s | 661, 662 | 132, 8, 2 | 146 |
| 16 | 11 | 7,726,159 | 13.1 s | 260F3B66BF9 | 92, 6, 245, 246, 43, 20, 15, 26 | 696 |
| 17 | 12 | 30,421,754 | 1.2 min | 8405, 146F2G8500G4, 146F2G8586G4 | 234, 314, 937, 172, 36 | 1,698 |
| 18 | 13 | 119,759,849 | 4.9 min | — | 2302, 703, 249, 73, 177, 74, 48, 11, 20, 7, 9, 2 | 3,677 |
| 19 | 14 | 471,435,599 | 23.9 min | — | 1449, 87, 171, 318, 1380, 45, 117, 37, 92, 14, 4 | 3,716 |
| 20 | 15 | 1,855,967,519 | 144.5 min | — | 3175, 1730, 2710, 258, 614, 467, 207, 54, 12, 9, 7, 14, 3, 2 | 9,264 |

79 cycles longer than one in bases 2–20. Base 20 has 9,264 numbers on cycles.

### Factorions only, bases 21–38

The factorions in bases 2–20 are in the table above; both searches agree there. CPU time is summed over the tasks (bases 36–38 include a slower first version of the digit reader for bases past 36 and heavy sharing with the census); bases 2–38 took about an hour of wall time on 11 threads.

| base | D | search nodes | CPU time | nontrivial factorions (decimal) |
|---:|---:|---:|---:|---|
| 21 | 15 | 31,011 | 0.3 s | 25 |
| 22 | 16 | 48,850 | 0.7 s | — |
| 23 | 17 | 84,755 | 2.0 s | 1,175,342,075,206,371,480,506 |
| 24 | 18 | 132,048 | 3.9 s | 121, 122 |
| 25 | 18 | 253,931 | 13.9 s | — |
| 26 | 19 | 418,803 | 13.4 s | 2,554,945,949,267,792,653, 2,554,945,949,267,792,654 |
| 27 | 20 | 706,856 | 37.3 s | 5,162, 15,511,266,000,434,263,077,417,003 |
| 28 | 21 | 1,201,694 | 1.7 min | 144 |
| 29 | 22 | 2,045,550 | 2.0 min | — |
| 30 | 22 | 3,934,390 | 3.3 min | 9,158,749,082,185,220,449,342,855,718,547 |
| 31 | 23 | 7,031,221 | 5.0 min | — |
| 32 | 24 | 11,387,071 | 4.5 min | 274,716,917,283,731,052,265,521,640,532,641, 274,716,917,283,731,052,265,521,640,532,642 |
| 33 | 25 | 20,337,309 | 7.4 min | — |
| 34 | 26 | 37,972,998 | 11.7 min | 18,000,109,025,414,359,935,200,386,507,490, 8,505,776,248,524,129,345,704,131,790,637,513, 534,758,618,047,777,477,508,104,143,107,726,167, 535,289,113,281,800,215,201,773,008,128,742,106 |
| 35 | 26 | 58,824,657 | 15.8 min | 1,441 |
| 36 | 27 | 114,433,645 | 62.1 min | 295,241,305,446,212,678,223,851,660,458,757,144,548 |
| 37 | 28 | 207,585,296 | 121.3 min | 1,126,330,494,971,327,468,882,309,406,026,121,376,169,594 |
| 38 | 29 | 340,008,432 | 169.3 min | 383,221,119,611,008,975,296,796,004,067,209,041,063,001 |

### Published tables, rechecked

| | source | claim | ours |
|---|---|---|---|
| ✓ | this repo | factorion search and cycle census, bases 2–20 | same factorions in every base |
| ✓ | Wikipedia table | base 2: factorions ∅; cycles ∅ | factorions ∅; no cycles |
| ✓ | Wikipedia table | base 3: factorions ∅; cycles ∅ | factorions ∅; no cycles |
| ✓ | Wikipedia table | base 4: factorions 13; cycles 3 → 12 → 3 | factorions 13; 3 → 12 → 3 |
| ✓ | Wikipedia table | base 5: factorions 144; cycles ∅ | factorions 144; no cycles |
| ✓ | Wikipedia table | base 6: factorions 41, 42; cycles ∅ | factorions 41, 42; no cycles |
| ✓ | Wikipedia table | base 7: factorions ∅; cycles 36 → 2055 → 465 → 2343 → 53 → 240 → 36 | factorions ∅; 36 → 2055 → 465 → 2343 → 53 → 240 → 36 |
| ✓ | Wikipedia table | base 8: factorions ∅; cycles 3 → 6 → 1320 → 12 → 3; 175 → 12051 → 175 | factorions ∅; 3 → 6 → 1320 → 12 → 3; 175 → 12051 → 175 |
| ≠ | Wikipedia table | base 9: factorions 62558; cycles ∅ | factorions 62558; a 15-cycle through 308 |
| ✓ | Wikipedia table | base 10: factorions 145, 40585; cycles 871 → 45361 → 871; 872 → 45362 → 872; 169 → 363601 → 1454 → 169 | factorions 145, 40585; 169 → 363601 → 1454 → 169; 871 → 45361 → 871; 872 → 45362 → 872 |
| ✓ | Wikipedia, b = (m−1)! | m = 4, b = 6: 25 and 26 are factorions | base 6 factorions: 1, 2, 25, 26 |
| ✓ | Wikipedia, b = (m−1)! | m = 5, b = 24: 121 and 122 are factorions | base 24 factorions: 1, 2, 121, 122 |
| ✓ | Wikipedia, b = m! − m + 1 | m = 3, b = 4: 7 is a factorion | base 4 factorions: 1, 2, 7 |
| ✓ | Wikipedia, b = m! − m + 1 | m = 4, b = 21: 25 is a factorion | base 21 factorions: 1, 2, 25 |
| ✓ | Wikipedia | for b > 2, numbers with k ≥ b digits always map down (so cycles live below b^b) | largest digit count that can map up: D_b ≤ b − 1 in every base 3–38 |
| ✓ | OEIS A193163 (b-file, rows 2–39) | factorions in bases 2–39, 114 terms | same in all 37 rows searched (bases 2–38; row 39 not searched) |
| ✓ | OEIS A014080 | factorions in base 10: 1, 2, 145, 40585 | 1, 2, 145, 40585 |
| ✓ | OEIS A254499 | f(f(k)) = k: 1, 2, 145, 871, 872, 40585, 45361, 45362 | 1, 2, 145, 871, 872, 40585, 45361, 45362 |
| ✓ | OEIS A214285 | amicable pairs: 871, 45361, 872, 45362 | 871, 45361, 872, 45362 |
| ✓ | OEIS A306955 | f(f(f(k))) = k: 1, 2, 145, 169, 1454, 40585, 363601 | 1, 2, 145, 169, 1454, 40585, 363601 |
| ✓ | OEIS A188284 | every periodic point: 1, 2, 145, 169, 871, 872, 1454, 40585, 45361, 45362, 363601 | 1, 2, 145, 169, 871, 872, 1454, 40585, 45361, 45362, 363601 |
| ✓ | OEIS A061602 (b-file) | sum of digit factorials, n = 0..1000 | all the same |
| ✓ | OEIS A303935 (b-file) | size of the orbit of n, n = 0..1000 | all the same |
| ✓ | OEIS A173447 (b-file) | steps to the end of the first cycle, n = 0..60 | all the same (= orbit size − 1) |
| ✓ | OEIS A188283 (b-file) | 49 numbers ≤ 2003 whose orbit ends at a factorion | the same list, none missing |
| ✓ | Kiss (1977), via OEIS A303935 / A306955 | base 10: apart from the factorions, only the cycles 169 → 363601 → 1454 and 871 ↔ 45361, 872 ↔ 45362 | 169 → 363601 → 1454; 871 → 45361; 872 → 45362 |

The cycle counts per base (0, 0, 1, 0, 0, 1, 2, 1, 3, 4, 4, 3, 7, 3, 8, 5, 12, 11, 14 for b = 2..20), the number of
numbers on cycles (2, 2, 5, 3, 4, 8, 8, 18, 11, 71, 66, 125, 462, 146, 696, 1698, 3677, 3716, 9264) and the longest
cycle per base (1, 1, 2, 1, 1, 6, 4, 15, 3, 41, 45, 91, 240, 132, 246, 937, 2302, 1449, 3175) return nothing in an
OEIS search (December 2026).

## Run it

```sh
npm install
npm test                         # 30 tests: census vs brute force in bases 2–9, the two searches agree, …
npm run dev                      # the page
node tools/census.mts 2-16       # cycle census (bases 2–20: 28 min on 11 threads)
node tools/fixed.mts 2-30        # factorions only (bases 2–38: about an hour on 11 threads)
node tools/verify.mts            # recheck the published tables → runs/verify.json
node tools/page.mts              # slice the runs into runs/page.json for the page
```

Node 22+ (the tools run `.mts` files directly). No runtime dependencies.

## Files

- `src/sfd.ts` — SFD_b, the bound D, the multiset census (limb arithmetic, task split)
- `src/fixed.ts` — the pruned factorion search
- `src/main.ts`, `src/worker.ts`, `index.html` — the page
- `tools/` — census, factorion search, verification, page data
- `runs/census.json`, `runs/fixed.json`, `runs/verify.json` — results
- `ref/` — the OEIS b-files and Wikipedia wikitext used for the recheck (see `ref/SOURCES.md`)

## License

MIT © SEN LLC

<!-- sen-publish:links -->
## Links

- 🌐 Demo: https://sen.ltd/portfolio/factorion-cycles/
- 📝 記事: https://qiita.com/sen-ltd/items/34462d3585b1824e1f06
<!-- /sen-publish:links -->
