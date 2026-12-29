BEGIN READ ONLY;
SET LOCAL statement_timeout='40s';
WITH
bounds AS (SELECT timestamp '2025-12-31 16:00:00' AS start_utc,timestamp '2026-12-29 16:00:00' AS end_utc),
d AS (SELECT x.*,x.start_date+interval '8 hours' AS local_start FROM drives x,bounds b WHERE x.start_date>=b.start_utc AND x.start_date<b.end_utc AND car_id=1),
c AS (SELECT x.* FROM charging_processes x,bounds b WHERE x.start_date>=b.start_utc AND x.start_date<b.end_utc AND car_id=1),
p_month AS (SELECT extract(month FROM date+interval '8 hours')::int AS month,count(*) AS samples,count(DISTINCT(date+interval '8 hours')::date) AS days FROM positions,bounds b WHERE date>=b.start_utc AND date<b.end_utc AND car_id=1 GROUP BY 1),
d_month AS (SELECT extract(month FROM local_start)::int AS month,count(*) AS trips,round(sum(distance)::numeric,2) AS km,count(DISTINCT local_start::date) AS drive_days FROM d GROUP BY 1),
day_totals AS (SELECT local_start::date AS day,round(sum(distance)::numeric,2) AS km,sum(duration_min) AS minutes,count(*) AS trips FROM d GROUP BY 1),
last_sample AS (SELECT date+interval '8 hours' AS date,odometer,battery_level FROM positions WHERE car_id=1 ORDER BY date DESC LIMIT 1),
region_visits AS (SELECT DISTINCT d.id,CASE WHEN a.state IS NOT NULL AND a.state<>'' THEN a.state WHEN a.city IN('海淀区','昌平区','顺义区','朝阳区','怀柔区','丰台区','通州区','大兴区','东城区','西城区','密云区','石景山区') THEN '北京市' ELSE NULL END AS region FROM d JOIN addresses a ON a.id IN(d.start_address_id,d.end_address_id)),
charge_info AS (SELECT c.id,bool_or(ch.fast_charger_present) AS fast,max(ch.charger_power) AS peak_kw FROM c LEFT JOIN charges ch ON ch.charging_process_id=c.id GROUP BY c.id)
SELECT json_build_object(
 'year',2026,'timezone','Asia/Shanghai','period',json_build_object('start','2026-01-01','end','2026-12-29','days',363,'asOf',(SELECT date FROM last_sample)),
 'car',(SELECT json_build_object('name',name,'model','Model 3','variant','后轮驱动','color','黑色') FROM cars WHERE id=1),
 'summary',(SELECT json_build_object('trips',count(*),'distanceKm',round(sum(distance)::numeric,2),'drivingMinutes',sum(duration_min),'drivingDays',count(DISTINCT local_start::date),'shortTrips',count(*) FILTER(WHERE distance<10),'longTrips',count(*) FILTER(WHERE distance>=100),'nightTrips',count(*) FILTER(WHERE extract(hour FROM local_start)>=22 OR extract(hour FROM local_start)<5),'weekendTrips',count(*) FILTER(WHERE extract(isodow FROM local_start)>=6),'addressedTrips',count(*) FILTER(WHERE start_address_id IS NOT NULL AND end_address_id IS NOT NULL),'validEnergyTrips',count(*) FILTER(WHERE start_rated_range_km>end_rated_range_km AND distance>0),'estimatedDrivingKwh',round(sum((start_rated_range_km-end_rated_range_km)*0.1377) FILTER(WHERE start_rated_range_km>end_rated_range_km AND distance>0),2)) FROM d),
 'coverage',(SELECT json_build_object('sampleCount',sum(samples),'sampleDays',sum(days),'monthsWithSamples',count(*),'missingMonths',(SELECT json_agg(month) FROM generate_series(1,12) month WHERE month NOT IN(SELECT month FROM p_month))) FROM p_month),
 'months',(SELECT json_agg(json_build_object('month',m,'trips',coalesce(dm.trips,0),'km',coalesce(dm.km,0),'drivingDays',coalesce(dm.drive_days,0),'samples',coalesce(pm.samples,0),'sampleDays',coalesce(pm.days,0)) ORDER BY m) FROM generate_series(1,12) m LEFT JOIN d_month dm ON dm.month=m LEFT JOIN p_month pm ON pm.month=m),
 'hours',(SELECT json_agg(json_build_object('hour',h,'trips',coalesce(z.n,0)) ORDER BY h) FROM generate_series(0,23) h LEFT JOIN(SELECT extract(hour FROM local_start)::int AS h,count(*) n FROM d GROUP BY 1) z USING(h)),
 'weekdays',(SELECT json_agg(json_build_object('day',w,'trips',coalesce(z.n,0)) ORDER BY w) FROM generate_series(1,7) w LEFT JOIN(SELECT extract(isodow FROM local_start)::int AS w,count(*) n FROM d GROUP BY 1) z USING(w)),
 'days',(SELECT json_agg(json_build_object('date',day,'km',km,'trips',trips) ORDER BY day) FROM day_totals),
 'highlights',json_build_object(
  'longestTrip',(SELECT json_build_object('date',local_start::date,'km',round(distance::numeric,2),'minutes',duration_min,'startRegion',coalesce(a.state,'地址未解析'),'endRegion',coalesce(e.state,'地址未解析')) FROM d LEFT JOIN addresses a ON a.id=d.start_address_id LEFT JOIN addresses e ON e.id=d.end_address_id ORDER BY distance DESC LIMIT 1),
  'busiestDay',(SELECT json_build_object('date',day,'km',km,'trips',trips,'minutes',minutes) FROM day_totals ORDER BY km DESC LIMIT 1),
  'longestDuration',(SELECT json_build_object('date',local_start::date,'km',round(distance::numeric,2),'minutes',duration_min) FROM d ORDER BY duration_min DESC LIMIT 1)),
 'regions',(SELECT json_agg(json_build_object('name',region,'trips',n) ORDER BY n DESC) FROM(SELECT region,count(*) AS n FROM region_visits WHERE region IS NOT NULL GROUP BY region) z),
 'charging',(SELECT json_build_object('sessions',count(*),'energyAddedKwh',round(sum(charge_energy_added),2),'energyUsedKwh',round(sum(charge_energy_used),2),'meteredSessions',count(charge_energy_used),'minutes',sum(duration_min),'pricedSessions',count(cost),'averageStartPercent',round(avg(start_battery_level),1),'averageEndPercent',round(avg(end_battery_level),1),'fastSessions',(SELECT count(*) FROM charge_info WHERE fast),'knownTypeSessions',(SELECT count(fast) FROM charge_info),'peakKw',(SELECT max(peak_kw) FROM charge_info)) FROM c),
 'updates',(SELECT json_agg(json_build_object('date',(start_date+interval '8 hours')::date,'version',version) ORDER BY start_date) FROM updates,bounds b WHERE start_date>=b.start_utc AND start_date<b.end_utc AND car_id=1),
 'latest',(SELECT json_build_object('odometerKm',round(odometer::numeric,1),'batteryPercent',battery_level) FROM last_sample)
);
COMMIT;
