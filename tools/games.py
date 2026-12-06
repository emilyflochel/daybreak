import random,json,sys
from functools import lru_cache
rng=random.Random(2026)
# ---------- Quick Maths ----------
def reach(nums):
    n=len(nums); val={}
    for i in range(n): val[1<<i]={nums[i]:1}
    full=(1<<n)-1
    for S in range(1,full+1):
        if S in val: continue
        out={}
        sub=(S-1)&S
        while sub:
            o=S^sub
            if sub<o and sub in val and o in val:
                for a,ca in val[sub].items():
                    for b,cb in val[o].items():
                        c=ca+cb
                        for r in (a+b, a*b, abs(a-b), (a//b if b and a%b==0 else None), (b//a if a and b%a==0 else None)):
                            if r and r>0 and (r not in out or out[r]>c+1): out[r]=c+1
            sub=(sub-1)&S
        # a subset's values also include values of its own sub-subsets (not using all tiles)
        val[S]=out
    allv={}
    for S,d in val.items():
        k=bin(S).count('1')
        for v in d:
            if v not in allv or allv[v]>k: allv[v]=k
    return allv
maths=[]
while len(maths)<740:
    big=rng.choice([25,50,75,100]); small=[rng.randint(1,10) for _ in range(5)]
    if max(small.count(x) for x in small)>2: continue
    tiles=[big]+sorted(small,reverse=True)
    rv=reach(tiles)
    t=rng.randint(101,499)
    if t in rv and rv[t]>=4:   # needs at least 4 tiles: not trivial
        maths.append([tiles,t])
json.dump(maths,open('maths.json','w'))
print('maths',len(maths),maths[:3])
