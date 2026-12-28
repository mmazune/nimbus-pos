# 14. Parking and car keys (researched, not in the build)

**Status: queued as T65, after the first venue. Nothing of this is drawn or built yet.** Moses, 28 Dec 2026: "sometimes these guys park the cars themselves. Could they attach like temporary tags and throw the keys somewhere? … Enter a number plate. They put something on the car key with a QR code. We can scan using a phone. Just research about it, but do not implement it."

Grades: [V] opened and read · [2H] a review or a summary says so · [P] our proposal.

## In short
1. **The idea works, and others sell it alone.** A tag on the key, a code on the tag, the plate in the phone. The best of them need no app on the guest's phone: he scans the tag and asks for his car from a page [2H: ValetFox].
2. **Ours can do what theirs cannot:** the car belongs to the bill. When the bill is paid, the car can be called; the parking fee, if there is one, is a line on the same bill.
3. **The danger is not the software. It is the car.** A Ugandan court has made a guest house pay for a motorcycle stolen from its yard, although it was free and only its guard had taken the vehicle in [V]. Taking somebody's key makes the venue answerable for the car. The app's first job is therefore proof: who took it, how it looked, where the key hung, who gave it back and to whom.
4. **A venue needs three things before it switches this on**, and none of them is ours: insurance that covers guests' cars, words on the tag and on a sign from a lawyer, and a key box that locks.

## What happens, step by step
| Step | Who | What the phone does |
|---|---|---|
| 1. The car arrives | Parking attendant | Types the plate, or takes a photo and the phone reads it; he corrects it if it is wrong. If the plate came before, make and colour are filled in |
| 2. Tag | Attendant | Scans one of the venue's own plastic tags. **The tag has two halves with the same number and code:** one goes on the key, one to the guest. Tags are used again, so there is nothing to print and nothing to run out of |
| 3. How it looks | Attendant | Four photos, one for each side, 15 seconds. A tap on a drawing of a car where it is already scratched. Without the photos the car cannot be taken in; on a very busy night the supervisor may allow two |
| 4. Parked | Attendant | Where it stands (row or bay, or "on the road by the bank") and which hook the key is on. The person who drove it is written by itself |
| 5. The guest sits | Waiter, or nobody | The tag's number may be put on the table's bill. Never needed |
| 6. "My car, please" | Guest, waiter or cashier | The guest scans his half: a page with no app, one button. Or he tells the waiter, or it is asked when the bill is paid. He sees "6 minutes" |
| 7. Fetched | Attendant | One attendant takes the call and nobody else can. The list is in the order it was asked |
| 8. Given back | Attendant | Scans the guest's half. The key goes only to that half. The photos of step 3 are on his screen if there is a quarrel. The guest signs for nothing |

**On the screen of the attendant**, in the same language as the kitchen board: *Asked for* (red after 8 minutes) · *Coming in* · *Parked* · *Given back*. One big search by plate or tag.

## When it goes wrong
| What | The rule [P] |
|---|---|
| The guest lost his half | The key goes out only with the plate, the phone number given at arrival, an identity card photographed, and the supervisor's PIN. Written in the day report |
| Somebody else asks for the car | The same rule. The guest who came can name one other person on his page |
| A scratch that "was not there" | The four photos, with their time. They cannot be changed or deleted before the night is closed |
| The car is still there at closing | The manager gets a list. The key goes to the safe with two names; the guest is rung in the morning |
| The attendant goes home with a key | He cannot end his shift while a key is on his name, as a waiter cannot with a table |
| A guest who has clearly drunk too much | The attendant can hold the key and call the supervisor: "Call a taxi?" No machine decides this. The venue writes its own rule |
| No internet | Everything works between the venue's machines. The guest's page does not; he shows his half |
| The phone dies | The tag has its number in big print and the key box has numbered hooks. Paper is enough for a night |
| Two cars, one plate typed wrongly | The tag is what counts, never the plate |
| Motorcycles (boda) | Same tag, no key: the tag goes on the handle and the photo is one |
| A big night, 80 cars in an hour | Plate and tag first, photos while the next car waits; at least one attendant for every 25 cars [P] |

## The law and the money
| Point | What we found | Grade |
|---|---|---|
| Who pays when a vehicle is stolen | *Amony Mary Stella v Okot Garimoi t/a 323 Royal Inn*, High Court at Gulu, Civil Appeal 99 of 2018, 22 May 2020. The inn's guard let a guest's motorcycle in for the night; it was stolen; the inn paid UGX 11,847,235 and 2.4 million in damages. Taking control of the vehicle made the inn its keeper, and it had to prove that it had been careful | [V] https://old.ulii.org/system/files/judgment/high-court-uganda/2020/116/high-court-uganda-2020-116.pdf |
| "Parked at owner's risk" | Helps only if the sign is easy to see and its words are clear, and never when the venue was grossly careless. A ticket that must be shown to get the car back points to the venue being the keeper | [V] same judgment |
| So | With keys taken, the venue should count on being answerable, insure it, and keep proof. **A lawyer writes the words on the tag, on the sign and on the guest's page.** We are not lawyers | [P] |
| Personal data | A plate with a name, a phone number and photos is personal data under the 2019 Act. Kept 30 days, or until a quarrel ends, then wiped. The guest's phone number goes when the car goes | [P], to be confirmed with the same lawyer as T48 |
| The fee | Free, one price, by the hour, or free above a sum on the bill. A line on the bill with VAT inside, like everything else. Tips for the attendant are his, and counted apart | [P] |

**Plates to accept.** The new digital series (`UA 001AA`, motorcycles `UMA 001AA`, trailers `T UA 001AA`) and the old one (`UAX 123A`) stand side by side for some years; government, diplomatic and foreign plates too. So: any letters and digits up to 10, never refused, and the reader on the phone only suggests.

## What others sell
| | What we take | What we leave |
|---|---|---|
| ValetFox [2H] | Tap or scan the tag, a page instead of an app, ask for the car from the table, one attendant takes each call, photos of damage | A monthly subscription of its own |
| SMS Valet, from about $99 a month [2H] | "Your car is ready" as a message | Every message costs money here; ours is the page, and a message only if the venue pays for it |
| Oobeo [2H] | Reads the plate with the camera; photos of damage | Cameras at a gate |
| OtoparkPro, about $10 a month [2H] | Proof that a simple version is enough | |

Not seen first-hand: none of these was opened signed in. Before T65 is written, one of them is tried for an evening, and one Kampala venue that already parks cars is watched for an hour.

## The run
| Run | Brings | Size | Waits for |
|---|---|---|---|
| **T65** parking and keys | A 23rd role, **parking attendant**, with one screen; tags, plates, photos, key hooks; the guest's page; the line on the bill; the list at closing; keys in the end of a shift; the wiping | 3 to 4 | The first venue live; T48 (the guest's page and the lawyer); a venue that parks cars and is insured for it |

It rests on things that will already exist by then: codes on paper that open a page (T18P, T48), photos kept with a record (T23), work that must be handed over before a shift ends (T16A, T21), and the alarm list (T27).

**What we build now so that nothing has to be undone:** nothing. A bill can already hold a line that is not a dish, and a role can be added without a change to the rights (T19).

## Added to what was asked
1. The guest's half of the tag, so the key never goes out on a face or a plate alone.
2. Four photos before the car moves; without them every scratch is the venue's.
3. The car can be asked for when the bill is paid, so nobody waits at the door.
4. An attendant cannot go home with a key on his name.
5. What happens to a car that is still there at closing.
6. Insurance and a lawyer's words before the first key is taken.
