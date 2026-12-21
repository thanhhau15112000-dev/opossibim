INSERT OR IGNORE INTO buildings(id,code,name,gender_type) VALUES ('demo-a','A','Tòa A','MALE'),('demo-b','B','Tòa B','FEMALE');
INSERT OR IGNORE INTO rooms(id,building_id,room_code,floor,room_type,capacity,monthly_price,maintenance)
VALUES ('demo-a101','demo-a','A-101',1,'STANDARD_4',8,800000,0),('demo-a102','demo-a','A-102',1,'STANDARD_4',10,700000,0),('demo-b201','demo-b','B-201',2,'AC_4',8,1100000,0),('demo-b202','demo-b','B-202',2,'SERVICE_2',6,1500000,1);
WITH nums(n) AS (VALUES(1),(2),(3),(4),(5),(6),(7),(8),(9),(10))
INSERT INTO beds(id,room_id,bed_code)
SELECT r.id||'-'||n,r.id,printf('G-%02d',n) FROM rooms r JOIN nums ON n<=r.capacity WHERE r.id IN ('demo-a101','demo-a102','demo-b201','demo-b202') AND NOT EXISTS(SELECT 1 FROM beds WHERE id=r.id||'-'||n);
