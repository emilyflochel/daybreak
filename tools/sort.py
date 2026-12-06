import random,json
from collections import deque
rng=random.Random(77)
CAP=4
def moves(st):
    st=[list(j) for j in st]
    for i,a in enumerate(st):
        if not a: continue
        c=a[-1]; k=0
        while k<len(a) and a[-1-k]==c: k+=1
        if k==len(a) and len(a)==CAP: continue  # done jar
        for j,b in enumerate(st):
            if i==j or len(b)>=CAP: continue
            if b and b[-1]!=c: continue
            if not b and k==len(a): continue  # pointless: whole jar to empty jar
            m=min(k,CAP-len(b))
            na=a[:-m]; nb=b+[c]*m
            ns=[x[:] for x in st]; ns[i]=na; ns[j]=nb
            yield ns
key=lambda st:tuple(sorted(tuple(j) for j in st))
def solved(st): return all(not j or (len(j)==CAP and len(set(j))==1) for j in st)
def bfs(st,limit=400000):
    seen={key(st)}; q=deque([(st,0)])
    while q:
        s,d=q.popleft()
        if solved(s): return d
        for n in moves(s):
            k=key(n)
            if k not in seen:
                seen.add(k); q.append((n,d+1))
                if len(seen)>limit: return None
    return -1
out=[]
while len(out)<370:
    tiles=[c for c in range(6) for _ in range(4)]; rng.shuffle(tiles)
    st=[tiles[i*4:i*4+4] for i in range(6)]+[[],[]]
    if any(len(set(j))==1 for j in st[:6]): continue
    d=bfs(st)
    if d and 12<=d<=20:
        out.append(''.join(str(x) for j in st[:6] for x in j)); print(len(out),d,flush=True)
json.dump(out,open('sort.json','w'))
