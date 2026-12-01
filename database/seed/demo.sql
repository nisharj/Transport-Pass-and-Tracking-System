begin;
insert into transport.routes(code, name) values ('DEMO-01', 'Lakeside to College Gate')
on conflict (code) do nothing;
insert into transport.stops(route_id, name, sequence, pickup, dropoff)
select r.id, s.name, s.sequence, s.pickup::time, s.dropoff::time
from transport.routes r cross join (values
    ('Lakeside Library', 1, '07:30', '17:20'),
    ('Market Circle', 2, '07:45', '17:05'),
    ('College Gate', 3, '08:00', '16:50')
) as s(name, sequence, pickup, dropoff)
where r.code = 'DEMO-01' on conflict (route_id, sequence) do nothing;
insert into transport.vehicles(registration, capacity) values ('DEMO-BUS-01', 32)
on conflict (registration) do nothing;
commit;
