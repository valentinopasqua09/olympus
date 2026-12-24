-- To paste once in the SQL editor of the project "olympus" (never in another one).
-- On 24 December 2026, between 18:20 and 18:55 in Paris, my own screen tests created spaces here by mistake and filled the five places.
-- They hold made-up students only. This erases exactly those, and shows what is left.
delete from private.spaces where created_at >= '2026-12-24 17:20+00' and created_at < '2026-12-24 17:55+00';
select code, created_at from private.spaces order by created_at;
