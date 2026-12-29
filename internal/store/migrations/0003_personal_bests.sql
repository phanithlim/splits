-- Best running times as COROS names them, like "5 km" or "Marathon".
CREATE TABLE personal_bests (
	name        text    PRIMARY KEY,
	time_s      integer NOT NULL,
	achieved_on date    NOT NULL
);
