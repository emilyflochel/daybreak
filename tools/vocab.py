from english_words import get_english_words_set
from wordfreq import zipf_frequency
import json
web=get_english_words_set(['web2'],lower=False,alpha=True)
gc=get_english_words_set(['gcide'],lower=False,alpha=True)
low={w for w in web if w.islower()}
BAD=set("""sex sexy damn hell kill rape slut whore bitch nazi drug drugs porn nude anal bomb gun guns dead death die died dies dying shit piss fag gay homo dick cock tit tits ass arse butt crap fuck penis negro slave hang hung booze drunk beer vodka wine rum gin ale lsd pot weed meth coke dope heroin crack opium virus aids hiv bra""".split())
def pick(L,th):
    out={}
    for w in low:
        if len(w)==L and w not in BAD:
            z=zipf_frequency(w,'en')
            if z>=th: out[w]=z
    return out
V={3:pick(3,3.6),4:pick(4,3.4),5:pick(5,3.2)}
for k,v in V.items(): print(k,len(v))
json.dump({k:v for k,v in V.items()},open('/home/claude/gen/vocab.json','w'))
