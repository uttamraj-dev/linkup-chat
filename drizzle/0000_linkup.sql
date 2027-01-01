CREATE TABLE rooms (id TEXT PRIMARY KEY, name TEXT NOT NULL, kind TEXT NOT NULL, created INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE members (room TEXT NOT NULL, id TEXT NOT NULL, token TEXT NOT NULL, name TEXT NOT NULL, seen INTEGER NOT NULL, PRIMARY KEY(room,id));
--> statement-breakpoint
CREATE TABLE messages (id TEXT PRIMARY KEY, room TEXT NOT NULL, sender TEXT NOT NULL, name TEXT NOT NULL, body TEXT NOT NULL, file TEXT, filename TEXT, size INTEGER, created INTEGER NOT NULL);
--> statement-breakpoint
CREATE INDEX messages_room_time ON messages(room,created);
--> statement-breakpoint
CREATE TABLE signals (id TEXT PRIMARY KEY, room TEXT NOT NULL, sender TEXT NOT NULL, recipient TEXT NOT NULL, kind TEXT NOT NULL, payload TEXT NOT NULL, created INTEGER NOT NULL);
--> statement-breakpoint
CREATE INDEX signals_recipient ON signals(room,recipient,created);
