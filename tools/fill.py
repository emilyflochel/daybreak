import json,random,sys
V=json.load(open('vocab.json'))
BAN=set(open('ban.txt').read().split()) if __import__('os').path.exists('ban.txt') else set()
W={int(k):{w:z for w,z in v.items() if w not in BAN} for k,v in V.items()}
PATTERNS={
 'A':['#...#','.....','.....','.....','#...#'],
 'B':['....#','.....','.....','.....','#....'],
 'C':['#....','.....','.....','.....','....#'],
 'D':['##...','#....','.....','....#','...##'],
}
def slots(p):
    S=[]
    for r in range(5):
        c=0
        while c<5:
            if p[r][c]!='#':
                s=c
                while c<5 and p[r][c]!='#': c+=1
                if c-s>=3: S.append(('A',[(r,x) for x in range(s,c)]))
                elif c-s>1: return None
            else: c+=1
    for c in range(5):
        r=0
        while r<5:
            if p[r][c]!='#':
                s=r
                while r<5 and p[r][c]!='#': r+=1
                if r-s>=3: S.append(('D',[(x,c) for x in range(s,r)]))
                elif r-s>1: return None
            else: r+=1
    return S
# index: (len,pos,letter)->set
IDX={}
for L,ws in W.items():
    for w in ws:
        for i,ch in enumerate(w): IDX.setdefault((L,i,ch),set()).add(w)
def cands(L,pat):
    s=None
    for i,ch in enumerate(pat):
        if ch!='.':
            t=IDX.get((L,i,ch),set())
            s=t if s is None else s&t
            if not s: return []
    return list(W[L]) if s is None else [w for w in s if w in W[L]]
def fill(p,rng,limit=4000):
    S=slots(p); grid={}
    for r in range(5):
        for c in range(5):
            if p[r][c]=='#': grid[(r,c)]='#'
    used=set(); n=[0]
    def pat(s): return ''.join(grid.get(x,'.') for x in s[1])
    def rec():
        n[0]+=1
        if n[0]>limit: return False
        open_=[s for s in S if '.' in pat(s)]
        full=[pat(s) for s in S if '.' not in pat(s)]
        if any(f not in W[len(f)] for f in full) or len(set(full))<len(full): return False
        if not open_: return True
        best=None
        for s in open_:
            cs=[w for w in cands(len(s[1]),pat(s)) if w not in used]
            if best is None or len(cs)<len(best[1]): best=(s,cs)
            if not cs: return False
        s,cs=best
        # prefer frequent words, randomised
        cs.sort(key=lambda w:-(W[len(w)][w]+rng.random()*1.5))
        for w in cs[:12]:
            saved={x:grid.get(x) for x in s[1]}
            for x,ch in zip(s[1],w): grid[x]=ch
            used.add(w)
            if rec(): return True
            used.discard(w)
            for x,v in saved.items():
                if v is None: grid.pop(x,None)
                else: grid[x]=v
        return False
    if rec():
        g=[''.join(grid[(r,c)] for c in range(5)) for r in range(5)]
        words=[''.join(grid[x] for x in s[1]) for s in S]
        return g,words
    return None
if __name__=='__main__':
    rng=random.Random(int(sys.argv[2]) if len(sys.argv)>2 else 1)
    N=int(sys.argv[1]); out=[]; seen=set()
    tries=0; USE={}; CAP=int(sys.argv[3]) if len(sys.argv)>3 else 2
    import collections
    while len(out)<N and tries<N*40:
        tries+=1
        k=rng.choice('AABCD')
        for w,c in USE.items():
            if c>=CAP: W[len(w)].pop(w,None)
        r=fill(PATTERNS[k],rng)
        if not r: continue
        g,words=r
        key=tuple(sorted(words))
        if key in seen: continue
        seen.add(key)
        for w in words: USE[w]=USE.get(w,0)+1
        score=min(W[len(w)][w] for w in words)
        out.append({'p':k,'grid':g,'words':words,'min':round(score,2)})
        print(json.dumps({'p':k,'grid':g,'words':words}),file=sys.stderr,flush=True)
    json.dump(out,open('fills.json','w'),indent=0)
