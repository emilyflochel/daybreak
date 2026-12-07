# Anagram words: common 5, 6 and 7 letter words with only one common answer for their letters.
import json,random
from english_words import get_english_words_set
from wordfreq import zipf_frequency, top_n_list
W2=get_english_words_set(['web2'],lower=False,alpha=True)
web={w for w in W2 if w.islower()}
gl=get_english_words_set(['gcide'],lower=True,alpha=True)
KEEP=set('carry creek wealthy pilot cliff boxer salmon robin heather holly grace empire polish plastic judge chuck kitty think jersey bride olive triumph major penny price sandy archer'.split())
name=lambda w:w.capitalize() in W2 and w not in KEEP
ban=set(open('ban.txt').read().split())|set("""sex sexy damn hell kill rape slut whore bitch nazi drug drugs porn nude anal bomb guns death dying shit piss dick cock tits arse butt crap fuck penis negro slave booze drunk vodka heroin opium virus naked bloody murder killer weapon pistol rifle bullet corpse suicide cancer tumour tumor prison sexual erotic lesbian breast breasts vagina condom divorce widow jesus christ satan devil allah muslim jewish hindu racist abigail austin carter morgan murphy porter tyler walker parker jackson didnt dont cant wont isnt wasnt couldnt shouldnt wouldnt doesnt havent arent werent hasnt hadnt youre theyre thats whats youve weve theyve aint mustnt neednt pussy sucking playboy bondage sensual firearm bipolar lunatic trump perjury leftist horny sexist slutty stripper nipple kinky pervert hooker rapist killing idiot covid tinder hostage coffin atheist atheism militia bomber ovarian kremlin panama surrey brock burke baxter hayward riley goodman freeman mommy daddy licking bikini color colored favor humor armor harbor rumor flavor honor jewelry labor neighbor odor vapor dutch russia canada warsaw mormon""".split())
common=[w for w in top_n_list('en',80000) if w.isalpha() and w.islower()]
key=lambda w:''.join(sorted(w))
groups={}
for w in common:
    if zipf_frequency(w,'en')>=2.3: groups.setdefault(key(w),set()).add(w)
TH={5:3.7,6:3.5,7:3.3}
pools={}
for L,th in TH.items():
    p=[w for w in common if len(w)==L and w in web and w not in ban and not name(w) and not w.endswith('s') and len(set(w))>=3
       and zipf_frequency(w,'en')>=th and groups.get(key(w),{w})=={w}]
    pools[L]=sorted(set(p))
    print(L,len(pools[L]),pools[L][:30])
rng=random.Random(77)
for L in pools: rng.shuffle(pools[L])
n=min(len(v) for v in pools.values())
days=[[pools[5][i],pools[6][i],pools[7][i]] for i in range(n)]
json.dump(days,open('ana.json','w'))
print('days',n)
