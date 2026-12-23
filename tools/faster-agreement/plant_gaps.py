"""Make the gapped copy of the specification: out/ gets draft 25's files with six deciding rules taken out."""
import sys,shutil,json
from pathlib import Path
SRC=Path(sys.argv[1]); OUT=Path(sys.argv[2])
S,C,A='SPEC.md','SCREEN.md','ACS.md'
E={
1:[(S,"| `FAULT_LEAVE` | 50 |\n","")],
2:[(S,"The person is the first person (never an agent), in the order of `staff`, whose `incident` is `null`; or, when `factory` holds `rota`, the last such person. Whether","It is a person (never an agent) whose `incident` is `null`. Whether"),
   (S,"an incident calls the last free person in `staff`, not the first (section 5.6); and someone is on call at night (section 5.12)","someone is on call at night (section 5.12)"),
   (S,"wakes one person: the last person in `staff` (never an agent) whose `incident` is `null`","wakes one person (never an agent) whose `incident` is `null`"),
   (A,"calls the first member of staff not on an incident (the last, once the `rota` is built), who drops","calls a member of staff not on an incident, who drops"),
   (A,"wakes the last person not on an incident, who mends","wakes a person not on an incident, who mends")],
3:[(S,"| `ship` when `focus` is `speed`; `wait` when `focus` is `care` or `lights_out` |","| `ship` or `wait`, by the `focus` |"),
   (S,"it only changes what people pick first, and lets reviews that wait too long ship unread.","it only changes what people pick first."),
   (C,"; a `review` card runs out as `wait` when `focus` is `care` or `lights_out`)",")"),
   (A,"and a review ships its job when `focus` is `speed` and waits when it is `care` or `lights_out`.","and a review ships its job or waits, by the `focus`.")],
4:[(S,"does no work at all in an hour whose number `H` is odd: they keep","does no work at all every other hour: they keep"),
   (S,"is held up the same way in an hour whose number `H` is odd (section 5.9","is held up the same way every other hour (section 5.9"),
   (S,"does no work in an hour whose number is odd (5.2, part 3)","does no work every other hour (5.2, part 3)"),
   (S,"goes at half pace. In an hour whose number `H` is odd, a member of staff","goes at half pace. Every other hour, a member of staff"),
   (S,"the same holds for agents in the night's 2nd, 4th and every even-numbered night hour, counting the first night hour as 1. Whether","the same holds for agents every other night hour. Whether"),
   (S,"in the same odd hours, so a person","in the same hours, so a person"),
   (S,"does nothing with them in an hour whose number `H` is odd, and in the night in the night's 2nd, 4th and every even-numbered night hour, counting the first night hour as 1: nothing","does nothing with them every other hour, by day and in the night: nothing"),
   (S,"does nothing, and touches nothing, in an hour whose number `H` is odd.","does nothing, and touches nothing, every other hour."),
   (C,"they do no work in odd hours;","they do no work every other hour;"),
   (A,"whose morale is low does no work in an hour whose number is odd.","whose morale is low does no work every other hour."),
   (A,"finishes nothing in an hour whose number is odd, and in every even-numbered night hour.","finishes nothing every other hour, by day and in the night."),
   (A,"While `drift` is at least `ROT_AT`, in an hour whose number is odd nobody","While `drift` is at least `ROT_AT`, every other hour nobody"),
   (A,"the same holds for agents in every even-numbered night hour.","the same holds for agents every other night hour."),
   (A,"low morale holds them up in odd hours;","low morale holds them up every other hour;")],
5:[(S,"| 2 | they pair with an agent at their desk and read every change | 1 | 10 |","| 2 | they pair with an agent at their desk and read every change |  | 10 |"),
   (A,"adds 1 at level 1 for a junior only, 1 at level 2 and 2 at level 3,","adds 1 at level 1 for a junior only, and 2 at level 3,")],
6:[(S,"| `SEVERANCE_DAYS` | 5 |\n",""),
   (S,"`SEVERANCE_DAYS` is 5, not 2 (a week's notice); and","`SEVERANCE_DAYS` is higher; and"),
   (C,"letting them go costs a week's notice;","letting them go costs money too;")],
}
if __name__=='__main__':
    shutil.copytree(SRC,OUT,ignore=shutil.ignore_patterns('.git')); T={f:(OUT/f).read_text() for f in (S,C,A)}
    for n,ed in E.items():
        for f,a,b in ed:
            assert T[f].count(a)==1,(n,f,a,T[f].count(a)); T[f]=T[f].replace(a,b)
    for f,t in T.items(): (OUT/f).write_text(t)
    print('six rules out,',sum(map(len,E.values())),'edits')
