-- Migrate in a single WAL transaction. Never open newer databases for writes.
return function(db)
    local version=db("PRAGMA user_version")[1].user_version
    assert(version<=2,"Unsupported world schema")
    if version>=2 then return end
    db("BEGIN IMMEDIATE")
    local ok,err=pcall(function()
        db("CREATE INDEX IF NOT EXISTS members_by_clan ON members(clan,donated DESC,id)")
        db("CREATE INDEX IF NOT EXISTS friends_by_recipient ON friends(recipient,sender)")
        db("CREATE INDEX IF NOT EXISTS targets_by_expiry ON targets(expires)")
        db("CREATE INDEX IF NOT EXISTS players_by_protection ON players(shield,cups)")
        db([[CREATE TABLE IF NOT EXISTS support_grants(
            id INTEGER PRIMARY KEY, ticket TEXT UNIQUE NOT NULL,
            player INTEGER NOT NULL REFERENCES players(id), amount INTEGER NOT NULL CHECK(amount BETWEEN 1 AND 500),
            created INTEGER NOT NULL, claimed INTEGER)]])
        db([[CREATE INDEX IF NOT EXISTS grants_by_player ON support_grants(player,claimed,id)]])
        db([[CREATE TABLE IF NOT EXISTS operations(
            id INTEGER PRIMARY KEY, created INTEGER NOT NULL, operator TEXT NOT NULL, action TEXT NOT NULL,
            player INTEGER REFERENCES players(id), ticket TEXT, details TEXT NOT NULL)]])
        db("PRAGMA user_version=2")
        db("COMMIT")
    end)
    if not ok then db("ROLLBACK") error(err) end
end
