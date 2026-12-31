"""One-time: the back and the inside of all of David's records, by Crate's own rules and corrected by eye. Only labels are kept, never
overwriting one that is there. Needs crate-v57 or later. Dry run unless called with --apply. Usage: python fill-more.py DATA_FOLDER [--apply]"""
import json, sys
sys.path.insert(0, "/app/server")
from crate_server import Library
FOUND = [json.loads(line) for line in """
{"id":12767489,"maybe":false,"add":[]}
{"id":15551225,"maybe":false,"add":[{"key":"5cd4cda55c57","kind":"back"}]}
{"id":24539324,"maybe":false,"add":[{"key":"41880011af76","kind":"back"}]}
{"id":24326492,"maybe":false,"add":[{"key":"bae53cd24e32","kind":"back"}]}
{"id":5709533,"maybe":false,"add":[{"key":"9f8d82115426","kind":"back"},{"key":"f5d657235210","kind":"both"}]}
{"id":20400667,"maybe":true,"add":[{"key":"037829958ce3","kind":"back"}]}
{"id":1953621,"maybe":false,"add":[{"key":"4300c8841f73","kind":"back"}]}
{"id":27355896,"maybe":false,"add":[{"key":"bb6b8e8e49e4","kind":"back"}]}
{"id":5047126,"maybe":false,"add":[{"key":"21ca74b2ce66","kind":"back"}]}
{"id":6845953,"maybe":false,"add":[{"key":"ba16ad5a345a","kind":"back"},{"key":"8cd0976582df","kind":"left"},{"key":"5ad50dd603ae","kind":"right"}]}
{"id":11754255,"maybe":false,"add":[{"key":"dc31f1f8a7f4","kind":"back"},{"key":"74b3e21e44c4","kind":"both","from":31974995,"n":1,"w":600,"h":302}]}
{"id":14405556,"maybe":false,"add":[{"key":"769c9b46b0a1","kind":"back"}]}
{"id":26168738,"maybe":false,"add":[]}
{"id":26168987,"maybe":false,"add":[]}
{"id":35662420,"maybe":false,"add":[{"key":"92d035ae9ab9","kind":"back"}]}
{"id":15390773,"maybe":false,"add":[{"key":"f6671f7d66cd","kind":"back"},{"key":"432cd8cc0835","kind":"left"},{"key":"35e98b88263c","kind":"right"}]}
{"id":13919617,"maybe":false,"add":[]}
{"id":8979642,"maybe":false,"add":[{"key":"ded57d966af1","kind":"back"}]}
{"id":16144015,"maybe":false,"add":[{"key":"c98bdfe1e09d","kind":"back"}]}
{"id":15282503,"maybe":false,"add":[]}
{"id":3692316,"maybe":false,"add":[{"key":"5a341e5bdbba","kind":"back"},{"key":"3724ad14487b","kind":"both"}]}
{"id":31994174,"maybe":false,"add":[]}
{"id":13512958,"maybe":false,"add":[{"key":"dc27d3982130","kind":"back"}]}
{"id":27039543,"maybe":false,"add":[{"key":"c76670fd4a43","kind":"back"}]}
{"id":8038657,"maybe":false,"add":[]}
{"id":20128924,"maybe":false,"add":[{"key":"102506e1fd52","kind":"back"}]}
{"id":24802121,"maybe":false,"add":[{"key":"e298366f062b","kind":"back"}]}
{"id":6226880,"maybe":false,"add":[{"key":"b1948e349fbb","kind":"back"}]}
{"id":22670252,"maybe":false,"add":[{"key":"c75360af5bf7","kind":"back"},{"key":"571473acd22a","kind":"left"},{"key":"94def4180769","kind":"right"}]}
{"id":29081371,"maybe":false,"add":[{"key":"d916f7bf96f9","kind":"back"},{"key":"dffed9a6f725","kind":"left"},{"key":"313fd16865f4","kind":"right"}]}
{"id":15000830,"maybe":false,"add":[{"key":"3458641ebd7b","kind":"back"},{"key":"c0a63d84cd53","kind":"both"}]}
{"id":15519616,"maybe":false,"add":[{"key":"6a3628b59df6","kind":"back"}]}
{"id":10621289,"maybe":false,"add":[{"key":"25e5b1198d2e","kind":"back"}]}
{"id":27185037,"maybe":false,"add":[{"key":"4bff8dd28033","kind":"back"},{"key":"f4dc4256d915","kind":"both","from":27744411,"n":1,"w":600,"h":298}]}
{"id":6657962,"maybe":false,"add":[{"key":"9d379660b5e4","kind":"back"}]}
{"id":27392967,"maybe":false,"add":[{"key":"b246e73494aa","kind":"back"},{"key":"0765854f78f9","kind":"both"}]}
{"id":5029962,"maybe":false,"add":[{"key":"db7d5f238217","kind":"back"},{"key":"f9233390b380","kind":"both"}]}
{"id":11602773,"maybe":false,"add":[{"key":"8dc192985c78","kind":"back"}]}
{"id":30099581,"maybe":false,"add":[{"key":"13cc4b6c9d78","kind":"back"},{"key":"8a774dba04a9","kind":"left"},{"key":"8be9c81ffa09","kind":"right"}]}
{"id":11781019,"maybe":false,"add":[{"key":"bf6388b57220","kind":"back"},{"key":"71bd49c869f8","kind":"left"},{"key":"15d9337e2abd","kind":"right"}]}
{"id":11213466,"maybe":false,"add":[{"key":"e3d122fc155a","kind":"back"}]}
{"id":28862509,"maybe":false,"add":[{"key":"bd51eeceefcb","kind":"back"}]}
{"id":16451943,"maybe":false,"add":[{"key":"9a5fc77fbeff","kind":"back"},{"key":"a8d9ca3ab605","kind":"left"},{"key":"4e8703e2d220","kind":"right"}]}
{"id":10208926,"maybe":false,"add":[{"key":"8036206c84f3","kind":"back"}]}
{"id":16176084,"maybe":false,"add":[{"key":"564c33545982","kind":"back"},{"key":"f3d05df10cb3","kind":"left"},{"key":"5451ffd246ec","kind":"right"}]}
{"id":28084621,"maybe":true,"add":[{"key":"83290357f3cf","kind":"back"}]}
{"id":15996029,"maybe":false,"add":[{"key":"4cc165f31203","kind":"back"}]}
{"id":4073069,"maybe":false,"add":[]}
{"id":6348757,"maybe":false,"add":[]}
{"id":28970005,"maybe":false,"add":[{"key":"003605ac17b0","kind":"back"}]}
{"id":9538401,"maybe":false,"add":[{"key":"3ec8449a9e00","kind":"back"}]}
{"id":32682981,"maybe":false,"add":[]}
{"id":14357279,"maybe":false,"add":[{"key":"a2707162a12c","kind":"back"}]}
{"id":17663968,"maybe":false,"add":[{"key":"19f523eefa84","kind":"back"},{"key":"be761a8c6a35","kind":"both","from":17700265,"n":1,"w":600,"h":286}]}
{"id":27037191,"maybe":false,"add":[{"key":"24b3089174af","kind":"back"},{"key":"d96f43e105f9","kind":"both","from":4218438,"n":2,"w":600,"h":280}]}
{"id":13229930,"maybe":false,"add":[{"key":"e19b1a799dd3","kind":"back"}]}
{"id":2996084,"maybe":false,"add":[]}
{"id":16482708,"maybe":false,"add":[]}
{"id":15388111,"maybe":false,"add":[{"key":"1fc2c2239d2b","kind":"back"},{"key":"185d49daaed6","kind":"both"}]}
{"id":24070997,"maybe":false,"add":[{"key":"c0b150c7ae64","kind":"back"},{"key":"eab1ced78c2b","kind":"left"},{"key":"47de5f9d6af5","kind":"right"}]}
{"id":15995952,"maybe":false,"add":[]}
{"id":37052001,"maybe":false,"add":[{"key":"b13853368706","kind":"back"}]}
{"id":7986029,"maybe":false,"add":[{"key":"8341f78ac0e7","kind":"back"}]}
{"id":6960063,"maybe":false,"add":[{"key":"13bac055fcc2","kind":"back"}]}
{"id":7379256,"maybe":false,"add":[{"key":"b07d18049d93","kind":"back"}]}
{"id":11675341,"maybe":false,"add":[]}
{"id":26126561,"maybe":false,"add":[{"key":"99e17b465df1","kind":"back"}]}
{"id":25360807,"maybe":false,"add":[]}
{"id":28867465,"maybe":false,"add":[{"key":"3d7adc56bc32","kind":"back"}]}
{"id":14673975,"maybe":false,"add":[{"key":"9a3264dc0e17","kind":"back"}]}
{"id":13972555,"maybe":false,"add":[{"key":"0351e44e5cbe","kind":"back"},{"key":"ffe01f2ccb1d","kind":"left"},{"key":"141c2ac4f911","kind":"right"}]}
{"id":20866957,"maybe":false,"add":[{"key":"0d6bafb6819e","kind":"back"}]}
{"id":20773879,"maybe":false,"add":[{"key":"2d18b0709389","kind":"back"},{"key":"1dcfb6f972a0","kind":"left"},{"key":"1ea44b966011","kind":"right"}]}
{"id":5109778,"maybe":false,"add":[{"key":"c13883ff1b08","kind":"back"}]}
{"id":11287988,"maybe":false,"add":[]}
{"id":8821792,"maybe":false,"add":[{"key":"cab51210cf1b","kind":"back"}]}
{"id":1507420,"maybe":false,"add":[{"key":"d96a1e22ef0a","kind":"back"}]}
{"id":11949055,"maybe":false,"add":[{"key":"6589d8b49e24","kind":"back"}]}
{"id":3615447,"maybe":false,"add":[{"key":"26e914cf48f9","kind":"back"}]}
{"id":19588483,"maybe":false,"add":[{"key":"6966858ea8ca","kind":"back"}]}
{"id":6394155,"maybe":false,"add":[]}
{"id":10590808,"maybe":false,"add":[{"key":"266903bb34ed","kind":"back"}]}
{"id":7880342,"maybe":false,"add":[{"key":"d3a746b841a2","kind":"back"}]}
{"id":13259194,"maybe":false,"add":[{"key":"3cd37da0c731","kind":"back"}]}
{"id":16199805,"maybe":false,"add":[{"key":"5e505135f5b3","kind":"back"},{"key":"968437542a98","kind":"left"},{"key":"96a6ca6d35bc","kind":"right"}]}
{"id":9049062,"maybe":false,"add":[]}
{"id":12182075,"maybe":true,"add":[]}
{"id":9377446,"maybe":false,"add":[]}
{"id":28614469,"maybe":false,"add":[{"key":"9b1eb3630146","kind":"back"},{"key":"82496a36e8e5","kind":"left"},{"key":"86af2648a487","kind":"right"}]}
{"id":18391645,"maybe":false,"add":[{"key":"98192d1df92d","kind":"back"}]}
{"id":21179194,"maybe":false,"add":[]}
{"id":14863029,"maybe":false,"add":[{"key":"dd9dd5764425","kind":"back"}]}
{"id":13961929,"maybe":false,"add":[{"key":"d7a817b36a28","kind":"back"}]}
{"id":3544490,"maybe":false,"add":[{"key":"b565b3f543cb","kind":"back"},{"key":"184e6e7b2e36","kind":"both"}]}
{"id":9212857,"maybe":true,"add":[{"key":"fa5343707d14","kind":"back","from":9224282,"n":1,"w":600,"h":591}]}
{"id":4966825,"maybe":false,"add":[{"key":"37184e2ca2fa","kind":"back"},{"key":"18d3ca10f4ee","kind":"left"},{"key":"fafe68252237","kind":"right"}]}
{"id":13403985,"maybe":false,"add":[{"key":"e2e34123177e","kind":"back"},{"key":"2407f9506818","kind":"left"},{"key":"49bae4a1b948","kind":"right"}]}
{"id":15653724,"maybe":false,"add":[]}
{"id":19084276,"maybe":false,"add":[{"key":"560fc04f1e42","kind":"back"}]}
""".strip().split("\n")]
INSIDE = {"both", "left", "right"}
want = {str(f["id"]): f for f in FOUND}
lib, changes, seen = Library(sys.argv[1]), [], set()
for id_, data in lib.db.execute("SELECT id, data FROM items WHERE deleted = 0").fetchall():
    i = json.loads(data)
    rid = str(i.get("discogsID"))
    if rid not in want:
        continue
    seen.add(rid)
    had = json.loads(i.get("extras") or "{}")
    if had.get("looked"):  # already done, by this or by Crate
        continue
    entries = had.get("list", [])
    keys, kinds = {e.get("key") for e in entries}, {e.get("kind") for e in entries}
    inside, closed = bool(kinds & INSIDE), had.get("gatefold") is False
    add = [e for e in want[rid]["add"] if e["key"] not in keys and not (e["kind"] in INSIDE and (inside or closed)) and e["kind"] not in kinds]
    new = {k: had[k] for k in ("gatefold",) if had.get(k) is not None}
    new["looked"] = 1
    if want[rid]["maybe"] and had.get("gatefold") is None and not inside:
        new["maybe"] = True
    new["list"] = entries + add
    print(i["title"], "|", i["format"], "| had", len(entries), "| adds", ", ".join(e["kind"] + (" from " + str(e["from"]) if "from" in e else "") for e in add) or "nothing", "| maybe" if "maybe" in new else "")
    changes.append({"id": id_, "set": {"extras": json.dumps(new, separators=(",", ":"))}})
print("to change:", len(changes), "not there:", sorted(set(want) - seen))
if "--apply" in sys.argv:
    lib.apply(changes)
    print("applied:", len(changes))
