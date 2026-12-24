-- Seed data for SDN Pasawahan 1 (Jl. Sayati Hilir No. 111, Kec. Margahayu, Kab. Bandung)
-- Aman dijalankan berulang (idempotent) untuk `supabase db reset` / `psql -f supabase/seed.sql`.
-- Kompatibel dengan schema migrations 0001-0003 (attendance_sessions unique(session_date,class_id),
-- students unique(barcode_code/nisn), attendances partial unique per siswa/guru per hari).
-- Data siswa diambil dari Excel: daftar_pd-SDN PASAWAHAN 01-2026-12-15 18_58_46.xlsx (364 siswa).
set search_path = public, extensions;

-- 1. School settings (radius 100 m, koordinat perkiraan lokasi sekolah)
insert into public.school_settings (id, school_name, school_address, latitude, longitude, radius_meters, default_learning_mode)
values (
  1,
  'SDN Pasawahan 1',
  'Jl. Sayati Hilir No. 111, Kec. Margahayu, Kab. Bandung',
  -6.9719,
  107.5791,
  100,
  'TATAP_MUKA'
)
on conflict (id) do update set
  school_name = excluded.school_name,
  school_address = excluded.school_address,
  latitude = excluded.latitude,
  longitude = excluded.longitude,
  radius_meters = excluded.radius_meters,
  default_learning_mode = excluded.default_learning_mode;

-- 2. Kelas 1A - 6B
insert into public.classes (name, grade, section, academic_year)
values
  ('1A',1,'A','2025/2026'),
  ('1B',1,'B','2025/2026'),
  ('2A',2,'A','2025/2026'),
  ('2B',2,'B','2025/2026'),
  ('3A',3,'A','2025/2026'),
  ('3B',3,'B','2025/2026'),
  ('4A',4,'A','2025/2026'),
  ('4B',4,'B','2025/2026'),
  ('5A',5,'A','2025/2026'),
  ('5B',5,'B','2025/2026'),
  ('6A',6,'A','2025/2026'),
  ('6B',6,'B','2025/2026')
on conflict (name) do nothing;

-- 3. Akun demo Auth + Profile (3 role ONLY: admin, guru, wali_murid)
-- Password demo untuk semua akun: Password123!
-- CATATAN: insert langsung ke auth.users/auth.identities bisa gagal di remote Supabase
-- (permission/ownership). Blok ini dibuat "best effort" agar data public.* tetap masuk.
do $$
declare
  v_users jsonb := '[
    {"id":"00000000-0000-0000-0000-000000000001","email":"admin@sdnpasawahan1.sch.id","name":"Admin SDN Pasawahan 1","role":"admin"},
    {"id":"10000000-0000-0000-0000-000000000001","email":"ratna.gumilang@sdnpasawahan1.sch.id","name":"Ratna Putri Gumilang, S.Pd","role":"guru"},
    {"id":"10000000-0000-0000-0000-000000000002","email":"farida.suryani@sdnpasawahan1.sch.id","name":"Farida Maisa Suryani","role":"guru"},
    {"id":"10000000-0000-0000-0000-000000000003","email":"indri.purwanti@sdnpasawahan1.sch.id","name":"Indri Purwanti, S.Pd","role":"guru"},
    {"id":"10000000-0000-0000-0000-000000000004","email":"ineke.anggraeni@sdnpasawahan1.sch.id","name":"Ineke Anggraeni, S.Pd","role":"guru"},
    {"id":"10000000-0000-0000-0000-000000000005","email":"lukman.alhadi@sdnpasawahan1.sch.id","name":"Lukman Alhadi, S.Pd","role":"guru"},
    {"id":"10000000-0000-0000-0000-000000000006","email":"yusuf.rochman@sdnpasawahan1.sch.id","name":"Yusuf Ali Rochman, S.Pd","role":"guru"},
    {"id":"10000000-0000-0000-0000-000000000007","email":"winda.oktaviani@sdnpasawahan1.sch.id","name":"Winda Asri Oktaviani, S.Pd.SD","role":"guru"},
    {"id":"10000000-0000-0000-0000-000000000008","email":"sri.wartiningsih@sdnpasawahan1.sch.id","name":"Sri Wartiningsih, S.Pd","role":"guru"},
    {"id":"00000000-0000-0000-0000-000000000004","email":"wali.alya@sdnpasawahan1.sch.id","name":"Rina Wulandari","role":"wali_murid"},
    {"id":"00000000-0000-0000-0000-000000000005","email":"wali.fajar@sdnpasawahan1.sch.id","name":"Dedi Kurniawan","role":"wali_murid"}
  ]'::jsonb;
  u jsonb;
begin
  for u in select * from jsonb_array_elements(v_users) loop
    begin
      if not exists (select 1 from auth.users where id = (u->>'id')::uuid) then
        insert into auth.users (
          instance_id, id, aud, role, email, encrypted_password,
          email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
          created_at, updated_at, confirmation_token, recovery_token,
          email_change_token_new, email_change
        ) values (
          '00000000-0000-0000-0000-000000000000',
          (u->>'id')::uuid,
          'authenticated',
          'authenticated',
          u->>'email',
          crypt('Password123!', gen_salt('bf')),
          now(),
          '{"provider":"email","providers":["email"]}'::jsonb,
          jsonb_build_object('full_name', u->>'name'),
          now(), now(), '', '', '', ''
        );
        insert into auth.identities (
          id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at
        ) values (
          (u->>'id')::uuid,
          (u->>'id')::uuid,
          u->>'email',
          jsonb_build_object('sub', u->>'id', 'email', u->>'email'),
          'email',
          now(), now(), now()
        );
      end if;
    exception
      when insufficient_privilege or unique_violation or foreign_key_violation or others then
        raise notice 'Lewati pembuatan auth user % (%): %', u->>'email', sqlstate, sqlerrm;
    end;

    begin
      insert into public.profiles (id, full_name, role, nip_nik, phone)
      values ((u->>'id')::uuid, u->>'name', u->>'role', null, null)
      on conflict (id) do update set full_name = excluded.full_name, role = excluded.role, is_active = true;
    exception
      when foreign_key_violation or others then
        -- profiles.id mereferensi auth.users(id); bila user auth tidak dibuat, profile dilewati.
        raise notice 'Lewati profile % (%): %', u->>'email', sqlstate, sqlerrm;
    end;
  end loop;
end $$;

-- 4. Penugasan wali kelas (data asli SDN Pasawahan 1; mendukung multi-kelas via class_teachers)
-- mapping: Ratna(1A,1B), Farida(2A,2B), Indri(3A), Ineke(3B), Lukman(4A,4B), Yusuf(5A,5B), Winda(6A), Sri(6B)
insert into public.class_teachers (class_id, teacher_id, is_primary)
select c.id, t.teacher_id, true
from (
  values
    ('1A','10000000-0000-0000-0000-000000000001'::uuid),
    ('1B','10000000-0000-0000-0000-000000000001'::uuid),
    ('2A','10000000-0000-0000-0000-000000000002'::uuid),
    ('2B','10000000-0000-0000-0000-000000000002'::uuid),
    ('3A','10000000-0000-0000-0000-000000000003'::uuid),
    ('3B','10000000-0000-0000-0000-000000000004'::uuid),
    ('4A','10000000-0000-0000-0000-000000000005'::uuid),
    ('4B','10000000-0000-0000-0000-000000000005'::uuid),
    ('5A','10000000-0000-0000-0000-000000000006'::uuid),
    ('5B','10000000-0000-0000-0000-000000000006'::uuid),
    ('6A','10000000-0000-0000-0000-000000000007'::uuid),
    ('6B','10000000-0000-0000-0000-000000000008'::uuid)
) as t(class_name, teacher_id)
join public.classes c on c.name = t.class_name
where exists (select 1 from public.profiles p where p.id = t.teacher_id)
on conflict (class_id, teacher_id) do update set is_primary = excluded.is_primary;

-- 5. Data siswa dari Excel (seluruh rombel 1A - 6B)
with class_map as (
  select id, name from public.classes
),
seed_students(nisn, nis, full_name, gender, class_name, barcode_code) as (
  values
    ('3151306679','262705071','Abinaya Hanan Setiawan','L','5B','SDNP1-5B-0001'),
    ('3201934288','262701001','Abisaka Yandra Ibrahim','L','1A','SDNP1-1A-0001'),
    ('3173479417','232401001','Abizar Fauzan Rahmat','L','4B','SDNP1-4B-0001'),
    ('3192325412','262701002','ABRISAM YUNAN ABQARY','L','1A','SDNP1-1A-0002'),
    ('3186737323','252601001','Adara Shaqilla Laurinda','P','2B','SDNP1-2B-0001'),
    ('3176331934','242501001','ADEVA AFEN MEYSA','P','3B','SDNP1-3B-0001'),
    ('3193384942','262701003','Adhitama Muhammad Syahreza','L','1A','SDNP1-1A-0003'),
    ('3160641122','222301001','Adia Arialla','P','5A','SDNP1-5A-0001'),
    ('3171389366','232401002','ADIFA WULANDARI','P','4B','SDNP1-4B-0002'),
    ('3173720290','232401003','Adila Maudy','P','4A','SDNP1-4A-0001'),
    ('3179803978','232401004','Adirajada Bima Somantri','L','4A','SDNP1-4A-0002'),
    ('3190902300','262701004','ADITYA NUGRAHA','L','1A','SDNP1-1A-0004'),
    ('3173886182','242501002','Adnan Khoerul Insani','L','3B','SDNP1-3B-0002'),
    ('3150738714','252604072','ADRIAN PRADIPTA RISWANDI','L','5B','SDNP1-5B-0002'),
    ('3192249873','262701005','Adzra Nadhifa Syafa','L','1A','SDNP1-1A-0005'),
    ('3192740830','262701006','Agil Maulana Yusuf','L','1A','SDNP1-1A-0006'),
    ('3167710967','202502071','Ahmad Fahri Fauzan','L','4A','SDNP1-4A-0003'),
    ('3146556885','212201003','Ahmad Zamzam Fauzan Zaman','L','6A','SDNP1-6A-0001'),
    ('3199816052','262701007','Aidan Shyam','L','1A','SDNP1-1A-0007'),
    ('3173500890','242501004','Aileen Dwi Nathania Zahra','P','3A','SDNP1-3A-0001'),
    ('3165315260','222301002','Airin Azahra','P','5A','SDNP1-5A-0002'),
    ('3141703319','212201004','Aisyah Hasna Sofia','P','6B','SDNP1-6B-0001'),
    ('3194029911','262701008','Aisyah Khairrina Lestari','P','1B','SDNP1-1B-0001'),
    ('3189796336','252601002','Ajijaya Wicaksana Kusuma','L','2A','SDNP1-2A-0001'),
    ('3175098570','252601003','AKBAR ZAIN','L','2B','SDNP1-2B-0002'),
    ('3158205902','252604077','Akhyar Yandra Alfaruk','L','5A','SDNP1-5A-0003'),
    ('3163734378','232401007','Akifa Qanita Sofyan','P','4A','SDNP1-4A-0004'),
    ('3145082336','212201005','Akmal Padhil Anaqie','L','6A','SDNP1-6A-0002'),
    ('3179582513','242501005','Al-Ghiffari Jamaludin','L','3B','SDNP1-3B-0003'),
    ('3187457940','262701009','Albiyan Alfadia Muchtaram','L','1A','SDNP1-1A-0008'),
    ('3190237889','262701010','Aldilan Rohman Putra','L','1A','SDNP1-1A-0009'),
    ('3178814739','242501006','Aldy Surya','L','3A','SDNP1-3A-0002'),
    ('3155785469','222301003','Alesha Haura Athalia','P','5B','SDNP1-5B-0003'),
    ('3193096908','252601005','Alfarizi Hidayah Putra','L','2A','SDNP1-2A-0002'),
    ('3149747821','212201006','Alfatir Maximus Munthe','L','6A','SDNP1-6A-0003'),
    ('3195932872','252601006','Algifari Ikhsan Jaya','L','2A','SDNP1-2A-0003'),
    ('3141163069','212201007','Alif Ahmad Abdul Aziz','L','6A','SDNP1-6A-0004'),
    ('3141432173','212201008','Alif Yunus Ramadan','L','6B','SDNP1-6B-0002'),
    ('3153635814','222301004','ALIFATUL HASBI ASH-SHIDDIQIE','L','5B','SDNP1-5B-0004'),
    ('3209783214','262701011','Alin Nisa Lu''Lua Mulyana','P','1A','SDNP1-1A-0010'),
    ('3176890137','242501007','Allina Dwi Andira','P','3A','SDNP1-3A-0003'),
    ('3152107478','222301005','Almer Zain Ramdani','L','5A','SDNP1-5A-0004'),
    ('3155783698','222301006','Alula Farzana Ayunindya','P','5B','SDNP1-5B-0005'),
    ('3160087084','232401008','ALULA FARZANA AYUNINDYA','P','4A','SDNP1-4A-0005'),
    ('3198051386','262701012','ALULA SABIRA MAHREEN','P','1A','SDNP1-1A-0011'),
    ('3172615333','242501008','ALULA SHAQUEENA','P','3A','SDNP1-3A-0004'),
    ('3186102392',NULL,'ALYA NURCAHYA','P','2B','SDNP1-2B-0003'),
    ('3170081407','232401009','Alzam Walid Ahza Anaqie','L','4A','SDNP1-4A-0006'),
    ('3143394222','212201009','AMANDA ALMIRAH PUTRI','P','6A','SDNP1-6A-0005'),
    ('3164591241','232401010','Amar Fatih Arrazka','L','4A','SDNP1-4A-0007'),
    ('3172638659','242501009','AMARKA ZAIN MAULANA','L','3A','SDNP1-3A-0005'),
    ('3188970194','252601007','Anandila Alfiah Hibatillah','P','2A','SDNP1-2A-0004'),
    ('3182328361','252601008','Andin Yumna Aulia','P','2A','SDNP1-2A-0005'),
    ('3146144082','232403069','Andini Siti Rahmawati','P','6B','SDNP1-6B-0003'),
    ('3176382432','262703070','ANDRA NOVAL FIRDAUS','L','3B','SDNP1-3B-0004'),
    ('3185618962','252601009','Anindia Putri Prayoga','P','2B','SDNP1-2B-0004'),
    ('3178276543','252603075','ANISA PUTRI JAYADI','P','4A','SDNP1-4A-0008'),
    ('3152466300','222301008','Annisa Nur Aini','P','5A','SDNP1-5A-0005'),
    ('3177831758','242501011','Aqila Fitria Hermansyah','P','3A','SDNP1-3A-0006'),
    ('3162002167','232401011','AQILLA MAULI SAFIRA','P','4A','SDNP1-4A-0009'),
    ('3190815796','262701013','AQILLA NURUL AGHNIA','P','1B','SDNP1-1B-0002'),
    ('3132205994','212201010','Aqshal Karim Pratama','L','6B','SDNP1-6B-0004'),
    ('3207663572','262701014','AQUEELA MALEKA BETRIANA SETIAWAN','P','1A','SDNP1-1A-0012'),
    ('3195705713','262701015','Arfan Fauzan Wijaya','L','1A','SDNP1-1A-0013'),
    ('3185493507','242501012','Arfan Hardiansyah','L','3A','SDNP1-3A-0007'),
    ('3161136204','232401012','Argani Ridwan Aqeela','L','4A','SDNP1-4A-0010'),
    ('3144321367','212201011','Arif Yusuf Ramadan','L','6B','SDNP1-6B-0005'),
    ('3185190702','252601010','Ariqa Fathina','P','2B','SDNP1-2B-0005'),
    ('3191151034','262701016','Arjuna Maldini Bagaskara','L','1A','SDNP1-1A-0014'),
    ('3179351516','242501014','Arka Maulid Raidhan','L','3B','SDNP1-3B-0005'),
    ('3193483447','262701017','Arkarayaan Ramadhan','L','1B','SDNP1-1B-0003'),
    ('3141655799','222302078','Arshaka Virendra Pratama','L','6B','SDNP1-6B-0006'),
    ('3199792254','262701018','Arshila Nur Zahra','P','1B','SDNP1-1B-0004'),
    ('0147793382','212201012','Arsyakha Khairul Azam','L','6A','SDNP1-6A-0006'),
    ('3167747572','232401013','Arsyil Tibi Syaputra Yousheva','L','4A','SDNP1-4A-0011'),
    ('3193334299','252601012','Arsyila hafizah Alfathunissa','P','2A','SDNP1-2A-0006'),
    ('3186736978','242501015','Ashalina Jennaira Jehan','P','3A','SDNP1-3A-0008'),
    ('3175290643','242501016','Ashilla Putri Supriyatna','P','3B','SDNP1-3B-0006'),
    ('3199739892','262701019','Asiyah Benazir Rohendra','P','1A','SDNP1-1A-0015'),
    ('3185356991','252601013','Asiyah Putri Anggun','P','2B','SDNP1-2B-0006'),
    ('3192073488','252601015','Atharauf Syafa Sanuri','L','2B','SDNP1-2B-0007'),
    ('3195263267','252601016','Aulia Nurliana Ramadhani','P','2B','SDNP1-2B-0008'),
    ('3168749176','232401015','Auzriel Arkha Sahdewa','L','4A','SDNP1-4A-0012'),
    ('3178072868','232401016','Aydan Sayyid Amjad','L','4A','SDNP1-4A-0013'),
    ('3200350315','262701020','Ayman Putra Pratama','L','1B','SDNP1-1B-0005'),
    ('3187860356','252601017','Azahra Nada Jayadi','P','2B','SDNP1-2B-0009'),
    ('3173938729','242502072','Azalea Febishafira Khaliqa Dzahin','P','4B','SDNP1-4B-0003'),
    ('3144816824','212201014','Azam Abdul Aziz','L','6A','SDNP1-6A-0007'),
    ('3195235382','262701021','Azka Aprilia Khoirunnisa','P','1B','SDNP1-1B-0006'),
    ('3179065556','242501017','Azka Arbani Pratama','L','3A','SDNP1-3A-0009'),
    ('3183457317','252601018','Azka Muhamad Rizqi','L','2B','SDNP1-2B-0010'),
    ('3176397093','232401017','Azkadina Kirei Syahira','P','4B','SDNP1-4B-0004'),
    ('3183828571','252601019','AZKIYA NURAZIZAH','P','2A','SDNP1-2A-0007'),
    ('3191715680','252601020','Azkya Farzana Meika','P','2B','SDNP1-2B-0011'),
    ('3190261178','262701022','Azlan Putra Firmansyah','L','1B','SDNP1-1B-0007'),
    ('3182863664',NULL,'AZMYA SABIYA NASIRA','P','2B','SDNP1-2B-0012'),
    ('3171922136','242501018','Azni Nur Oktaviani','P','3B','SDNP1-3B-0007'),
    ('3164551152','232401018','Azril Alli Zaflan Hanggara','L','4A','SDNP1-4A-0014'),
    ('3180451635','252601021','Azril rafisqy Riswandi','L','2B','SDNP1-2B-0013'),
    ('3175065918','242501019','Azzam Abidzar','L','3A','SDNP1-3A-0010'),
    ('3164243051','242501020','Bagas Rifki Fauzan','L','3B','SDNP1-3B-0008'),
    ('3159409135','242503065','BISMA LAZUARDI PUTRA','L','5B','SDNP1-5B-0006'),
    ('3143106006','212201015','Bisma Sakhi Zaidan','L','6A','SDNP1-6A-0008'),
    ('3153181972','222301011','Bunga Lestari Parulian','P','5A','SDNP1-5A-0006'),
    ('3176529376','242501022','Bunga Salsabila','P','3A','SDNP1-3A-0011'),
    ('3191707599','262702065','CHERYL VANIA ZEGA','P','2B','SDNP1-2B-0014'),
    ('3166256282','232401019','Daffina Alverina Ramadhannisa','P','4A','SDNP1-4A-0015'),
    ('3207528864','262701023','Davina Rafania Putri Farwandi','P','1A','SDNP1-1A-0016'),
    ('3164593837','232401020','DEA APRIYANI','P','4A','SDNP1-4A-0016'),
    ('3186068097','252601023','Deana Nazma Fadilah','P','2A','SDNP1-2A-0008'),
    ('3150487555','222301012','Delisha Intania Azzahra','P','5B','SDNP1-5B-0007'),
    ('3157624695','242503062','Delisha Salsabila Alifa Gunawan','P','5B','SDNP1-5B-0008'),
    ('3192111783','252601024','Della Semesta Ghassani','P','2B','SDNP1-2B-0015'),
    ('3154612877','262706078','DELLISA PUTRI SAYDUL HERMAWAN','P','6B','SDNP1-6B-0007'),
    ('3199667812','262701024','Deris Apriansyah Putra','L','1B','SDNP1-1B-0008'),
    ('3151425212','222301014','Desfani Alesha Zahra','P','5A','SDNP1-5A-0007'),
    ('3187066114','252601025','Desta Makeyla Fahira','P','2B','SDNP1-2B-0016'),
    ('3184722705','252601026','Dhafin Dzakiandra Kayana','L','2B','SDNP1-2B-0017'),
    ('3197592064','262701025','DHEFIN EL FATIH','L','1A','SDNP1-1A-0017'),
    ('3150997685','262705069','DIAZ ANGGARA NGUTRA','L','5A','SDNP1-5A-0008'),
    ('0143512286','212201016','Didan Ardiana Syahdan','L','6B','SDNP1-6B-0008'),
    ('3187802960','252601027','Dika Ramadan','L','2B','SDNP1-2B-0018'),
    ('3191820012','262701026','Dwi Saputra Pribadi','L','1B','SDNP1-1B-0009'),
    ('3152384984','222301015','Dzakira Aptani','P','5B','SDNP1-5B-0009'),
    ('3163797976','232401021','Earlyta Arsyfa Shalsabila','P','4B','SDNP1-4B-0005'),
    ('3157763007','222301016','EKA PERMANA','L','5B','SDNP1-5B-0010'),
    ('3175047897','242501023','EL ADDARA NADA ADIBA','P','3A','SDNP1-3A-0012'),
    ('3196514660','262701027','Elvano Rasya Nurhadi','L','1A','SDNP1-1A-0018'),
    ('3159731470','222301018','Elvira Uzhmah Khairiya','P','5A','SDNP1-5A-0009'),
    ('3171085532','232401023','Elysia Fairuz Khalisa','P','4A','SDNP1-4A-0017'),
    ('3155421345','232402075','FAHIRA FITRIA FAIHANAH','P','5B','SDNP1-5B-0011'),
    ('3183170856','252601029','Fahri Ramdhan Al-ghozali','L','2A','SDNP1-2A-0009'),
    ('3186728209','242501024','FANTASTIC IDEA','P','3B','SDNP1-3B-0009'),
    ('3192515392','262701028','Fares Adhyasta Rafasya','L','1B','SDNP1-1B-0010'),
    ('3193037791','252601030','Farzan Bariq Jamaludin','L','2B','SDNP1-2B-0019'),
    ('0158551806','222301019','Fasha Maulana Akbar','L','5B','SDNP1-5B-0012'),
    ('3180638878','252601031','Fatiya Aulia Nisa','P','2A','SDNP1-2A-0010'),
    ('3154188582','212201018','Fattah Nur Rojjaq','L','6B','SDNP1-6B-0009'),
    ('3166025770','232401025','Fikri Muhamad Sopari','L','4B','SDNP1-4B-0006'),
    ('3180343178','252601032','Fitra Ramdhani','L','2A','SDNP1-2A-0011'),
    ('3186426088','252601033','Fitriya Dewi Sinta','P','2A','SDNP1-2A-0012'),
    ('3184777216','252601034','Gaishan Syabani Ibrahim','L','2B','SDNP1-2B-0020'),
    ('3183450332','252601035','Ghaitsa Laila Dzikra','P','2A','SDNP1-2A-0013'),
    ('3151775117','222301021','Ghasany Kurnia Al Fazhri','L','5A','SDNP1-5A-0010'),
    ('3159193203','222301022','Ghestya Liyana Zahirah','P','5B','SDNP1-5B-0013'),
    ('3181033853','252601036','Ghia Syahilla Rizkia Setiawan','P','2A','SDNP1-2A-0014'),
    ('3188980930','252601037','Giandra Al Rijkie','L','2A','SDNP1-2A-0015'),
    ('0142182021','212201019','Gibran Ahmad Bahctiar','L','6A','SDNP1-6A-0009'),
    ('3181100266','262702066','GILBERT GIOVANI EL','L','2A','SDNP1-2A-0016'),
    ('3177588048','252601038','Hadi Putra','L','2A','SDNP1-2A-0017'),
    ('3157028232','212201021','Hafizh Achmad Ibrahim','L','6B','SDNP1-6B-0010'),
    ('3179188351','242501025','Haikal Apriliansyah','L','3A','SDNP1-3A-0013'),
    ('3150856777','222301023','Hamdan Nurrohman','L','5B','SDNP1-5B-0014'),
    ('3153182915','222301024','Hamzah Muhammad A''Said','L','5A','SDNP1-5A-0011'),
    ('3169400263','222301025','Hana Wardatul Jannah','P','5B','SDNP1-5B-0015'),
    ('3189312677','262703072','HANINDYA KHAERUNISSA SETIAWAN','P','3A','SDNP1-3A-0014'),
    (NULL,'262701029','Hazna Salma Khalisa','P','1A','SDNP1-1A-0019'),
    ('3175809848','242501026','Hazwan Fakhryzal','L','3A','SDNP1-3A-0015'),
    ('3202821871','262701030','Humaira Dewi Prasetia','P','1A','SDNP1-1A-0020'),
    ('3176462364','232401027','Ibni Muhammad fajar','L','4A','SDNP1-4A-0018'),
    ('3154239646','232402081','IHSAN HADIS SYAHIHA','L','5A','SDNP1-5A-0012'),
    ('3195473315','262701031','Innara Destria Septi','P','1B','SDNP1-1B-0011'),
    ('3202491470','262701032','INTANIA FALISHA AZALEA','P','1B','SDNP1-1B-0012'),
    ('3153188546','222301028','Irfan Apriliansyah','L','5B','SDNP1-5B-0016'),
    ('3178162655','242501027','JANEETA PUTRI NURSUTEJA','P','3B','SDNP1-3B-0010'),
    ('3188803555','252601039','Javas Saenamiku','L','2A','SDNP1-2A-0018'),
    ('3177407646','232401028','KAHFI MAULANA RIZQI','L','4A','SDNP1-4A-0019'),
    ('3195264542','2526010','KANAYA ISYANI KHUMAIRA','P','2A','SDNP1-2A-0019'),
    ('3161897903','222301029','Kanaya Muazara Nissa','P','5A','SDNP1-5A-0013'),
    ('3146377947','232404079','Kania Nanda Septiyani','P','6B','SDNP1-6B-0011'),
    ('3180507321','252601040','Kayla Afifah Hendaya','P','2B','SDNP1-2B-0021'),
    ('3177118226','232401029','Kayla Almira Qaireen','P','4B','SDNP1-4B-0007'),
    ('3190577788','262701033','Kayla Anindia Putri','P','1A','SDNP1-1A-0021'),
    ('3186515486','242501028','Kayla Nadifha Almaira','P','3B','SDNP1-3B-0011'),
    ('3181379579','252601041','Kayysha Alifah Hendaya','P','2B','SDNP1-2B-0022'),
    ('3170736188','232401030','Keisha Shaqile Putri Pratama','P','4B','SDNP1-4B-0008'),
    ('3172745402','232401031','KENISHA SHIRINE PUTRI PRATAMA','P','4B','SDNP1-4B-0009'),
    ('3188861355','252601042','Kenzi Abidzar Dikusumah','L','2A','SDNP1-2A-0020'),
    ('3152328143','232402073','KENZIE ARKANANTA PUTRA NUGRAHA','L','5B','SDNP1-5B-0017'),
    ('3150396226','232402071','Khairiyah Nur Oktaviani','P','5B','SDNP1-5B-0018'),
    ('3206660395','262701034','Khanaya Aura Putri','P','1B','SDNP1-1B-0013'),
    ('3196948524','252601043','Khansa Adelia Agustina','P','2B','SDNP1-2B-0023'),
    ('3177973392','252601044','Khoirul Firdaus','L','2B','SDNP1-2B-0024'),
    ('3162361811','232401032','Kinanti Ayudia Inara','P','4A','SDNP1-4A-0020'),
    ('3184311749','252601045','Kinza Kanzaki Karim','L','2A','SDNP1-2A-0021'),
    ('3180341606','242501030','Latifa Putri Khumaira','P','3A','SDNP1-3A-0016'),
    ('3175268979','242501031','Liana Kaliandra','P','3B','SDNP1-3B-0012'),
    ('3182299840','252601046','Luthfi Adhitama ziqri','L','2A','SDNP1-2A-0022'),
    ('3182295524','25260147','Luthfia Anggraeni','P','2A','SDNP1-2A-0023'),
    ('0148524714','212201023','Luthfia Zahra Afifah','P','6B','SDNP1-6B-0012'),
    ('3154551447','222301032','Luthfian Juna Putra Sebastian','L','5A','SDNP1-5A-0014'),
    ('3199100134','262701035','Luthfy Rafisqi Ramadhan','L','1A','SDNP1-1A-0022'),
    ('0159770730','212201024','Lutvia Veni Natasya','P','6B','SDNP1-6B-0013'),
    ('3176062875','242501033','M. Alza Revisqy Mauluddina','L','3A','SDNP1-3A-0017'),
    ('3179731103','242501034','M. Salman Alfarizi','L','3A','SDNP1-3A-0018'),
    ('3140522627','212201035','M. Shanan Dwi Putra','L','6A','SDNP1-6A-0010'),
    ('3169655048','222301072','Mahazio Namiabdhi','L','5A','SDNP1-5A-0015'),
    ('3140104725','212201025','Maila Rizqia Azzahra','P','6A','SDNP1-6A-0011'),
    ('3152975316','222301035','Maiza Alainaa Shanum','P','5A','SDNP1-5A-0016'),
    ('3170713877','232401033','Malika Alayya Putri Nugraha','P','4B','SDNP1-4B-0010'),
    ('3166545945','222301036','Marwa Izma Muthmainnah','P','5B','SDNP1-5B-0019'),
    ('3208796556','262701036','Maulana Sabqi','L','1A','SDNP1-1A-0023'),
    ('3196519645','262701037','Maureen Ainuha Ghalby','P','1A','SDNP1-1A-0024'),
    ('3156027558','262705073','MEZZALUNA AL RAMADHANI','P','5B','SDNP1-5B-0020'),
    ('3159266732','212201026','Mihrima Qolbhinadifha','P','6A','SDNP1-6A-0012'),
    ('3180964868','252601048','Mikayla Izzatunnisa','P','2A','SDNP1-2A-0024'),
    ('3160340960','222301071','Milan Azzahra','P','5A','SDNP1-5A-0017'),
    ('3199434274','262701038','Mochamad Arsya Putra Setiawan','L','1B','SDNP1-1B-0014'),
    ('3162992242','232401034','MOCHAMAD NAZRIL ALIANSYAH','L','4A','SDNP1-4A-0021'),
    ('3168794232','232401035','MOCHAMMAD FARIDZ ARDHANI','L','4B','SDNP1-4B-0011'),
    ('3175439959','242501035','Muhamad Fajar Sopian','L','3B','SDNP1-3B-0013'),
    ('3163060684','262704074','MUHAMAD FAREL AL GHIFARI','L','4B','SDNP1-4B-0012'),
    ('3150503778','242503061','Muhamad Febryansyah','L','5B','SDNP1-5B-0021'),
    ('3165702043','232401036','MUHAMAD RAFIF HIJRIYAH','L','4A','SDNP1-4A-0022'),
    ('3176459710','242501043','Muhamad Reyhan','L','3B','SDNP1-3B-0014'),
    ('3173173611','242501036','Muhamad Syaif Hazzard Ichiro','L','3B','SDNP1-3B-0015'),
    ('3169574787','232401037','Muhammad Abdul Majid','L','4B','SDNP1-4B-0013'),
    ('3194001159','262701039','Muhammad Abizar AR','L','1A','SDNP1-1A-0025'),
    ('3171458511','252601049','Muhammad Adam Firdaus','L','2B','SDNP1-2B-0025'),
    ('3151929342','222301038','Muhammad Adhi Yudha Prawira','L','5A','SDNP1-5A-0018'),
    ('3192967336','252601050','Muhammad Al Dzaky Permana','L','2B','SDNP1-2B-0026'),
    ('3189543764','252601051','Muhammad Al Farezy Abbasy Suhendar','L','2B','SDNP1-2B-0027'),
    ('3143307241','212201028','Muhammad Al Farizzi Iskandar Putra','L','6A','SDNP1-6A-0013'),
    ('3199778924','262701040','Muhammad Alfarizi Sugianto','L','1A','SDNP1-1A-0026'),
    ('3184619683','252601052','Muhammad Alfian Ginanjar','L','2B','SDNP1-2B-0028'),
    ('3200545260','262701041','Muhammad Alif Firdaus','L','1B','SDNP1-1B-0015'),
    ('3182839211','252601053','Muhammad Arfan Ramadhan','L','2B','SDNP1-2B-0029'),
    ('3191829322','262701042','Muhammad Arifin Ihsan','L','1B','SDNP1-1B-0016'),
    ('3179217123','242501037','MUHAMMAD ARKHAN ZULFADHLI','L','3B','SDNP1-3B-0016'),
    ('3202577445','262701043','Muhammad Arsena Aqsha Ar Rasyd','L','1A','SDNP1-1A-0027'),
    ('3172743996','242501038','Muhammad Azka Inzaghi','L','3A','SDNP1-3A-0019'),
    ('3152194622','222301039','Muhammad Azzam Razka Putra','L','5A','SDNP1-5A-0019'),
    ('3142972594','212201034','Muhammad Dzunnurain','L','6B','SDNP1-6B-0014'),
    ('3148294502','212201029','Muhammad Fabian Raditiansyah','L','6B','SDNP1-6B-0015'),
    ('3184703477','242501039','Muhammad fadliansyah Mahesa Putra','L','3B','SDNP1-3B-0017'),
    ('3143167456','212201030','Muhammad Farid Akbar Abdul Azis','L','6B','SDNP1-6B-0016'),
    ('3194167496','262701044','MUHAMMAD GABRIEL AL MALIK','L','1B','SDNP1-1B-0017'),
    ('3160294957','232401039','Muhammad Ghibran Baihaqqi','L','4A','SDNP1-4A-0023'),
    ('3189736510','252601054','Muhammad Gio','L','2A','SDNP1-2A-0025'),
    ('3169801534','222301041','Muhammad hafidz Ahsani','L','5A','SDNP1-5A-0020'),
    ('3201043950','262701045','Muhammad Hanif Kazimi','L','1B','SDNP1-1B-0018'),
    ('3182889537','252601055','Muhammad Hasan Al-Fajr','L','2B','SDNP1-2B-0030'),
    ('0157766434','222301033','Muhammad Ihsan Maulana Wijaya','L','5A','SDNP1-5A-0021'),
    ('3171632568','242501041','Muhammad Kaizan Khusairi','L','3B','SDNP1-3B-0018'),
    ('3202683130','262701046','Muhammad Keanu Syahermin','L','1B','SDNP1-1B-0019'),
    ('3151180314','222301042','Muhammad Labib Al-mushoddaq','L','5B','SDNP1-5B-0022'),
    ('3167433735','222301043','Muhammad Liwa Alhafidz','L','5B','SDNP1-5B-0023'),
    ('3171934888','232401040','Muhammad Rafa Fauzan','L','4B','SDNP1-4B-0014'),
    ('0155905314','212201032','Muhammad Rafif Sava','L','6A','SDNP1-6A-0014'),
    ('3171390527','242501042','Muhammad Rafsanjani','L','3A','SDNP1-3A-0020'),
    ('3142557271','222301044','MUHAMMAD RAGIL AKBARI','L','5B','SDNP1-5B-0024'),
    ('3158159453','222301045','Muhammad Rasyid Ramadhan','L','5B','SDNP1-5B-0025'),
    ('3169032196','232401041','Muhammad Razka Syabani','L','4A','SDNP1-4A-0024'),
    ('3180537728','252601056','MUHAMMAD RESTU PERDANA','L','2B','SDNP1-2B-0031'),
    ('3185322717','242501044','Muhammad Reyhan Shaquil Nugraha','L','3A','SDNP1-3A-0021'),
    ('0149784655','212201033','Muhammad Ridwan Irianto','L','6A','SDNP1-6A-0015'),
    ('3148714477','212201031','Muhammad Rifky Syaputra','L','6B','SDNP1-6B-0017'),
    ('3152479771','222301046','Muhammad Rikrik Gemi','L','5B','SDNP1-5B-0026'),
    ('3161806644','242501045','Muhammad Rizal Ashidiq','L','3B','SDNP1-3B-0019'),
    ('3155108206','222301047','Muhammad Rizky Aditia','L','5A','SDNP1-5A-0022'),
    ('3162284819','232401042','Muhammad Sendy Saputra','L','4A','SDNP1-4A-0025'),
    ('3185662167','252601057','Muhammad Tamaniyal Ula','L','2A','SDNP1-2A-0026'),
    ('3172896740','242501046','NABIEL GYANDRA SAPUTRA','L','3A','SDNP1-3A-0022'),
    ('3208869231','262701047','NABILA KAYLA PUTRI','P','1A','SDNP1-1A-0028'),
    ('3148965928','212201036','Nafisa Azzahra','P','6B','SDNP1-6B-0018'),
    ('3180706684','252601058','Nahda Meyvanza Ayudia orlin','P','2A','SDNP1-2A-0027'),
    ('3159852923','212201037','Naira Muazara Aisyah','P','6A','SDNP1-6A-0016'),
    ('3188531472','242501047','Naura Fathiya Almahyra','P','3B','SDNP1-3B-0020'),
    ('3141768925','232403080','Naurah Hisanah Khalisa Rahman','P','6A','SDNP1-6A-0017'),
    ('3196305204','262701048','Naureen Misha Syahira','P','1A','SDNP1-1A-0029'),
    ('3200319813','262701049','Nayla Azkiya Hinata','P','1B','SDNP1-1B-0020'),
    ('3183552727','252601059','Nazneen Faiha','P','2A','SDNP1-2A-0028'),
    ('3162909641','232401044','Neng Ratih','P','4B','SDNP1-4B-0015'),
    ('3165607229','232401045','Nidhal Rafiqi Risman','L','4A','SDNP1-4A-0026'),
    ('3163236835','232401046','Nita Natalia','P','4B','SDNP1-4B-0016'),
    ('3194708039','262701050','NOUFA SINDRI YANI','P','1A','SDNP1-1A-0030'),
    ('3167728156','232401047','Noumi Rahayu Dwi Agustina','P','4A','SDNP1-4A-0027'),
    ('3151738260','252603080','NOVAL EKKA YUDISTIRA','L','4B','SDNP1-4B-0017'),
    ('3178458529','242501048','Noviyanti Azahra','P','3A','SDNP1-3A-0023'),
    ('3177787103','242501049','Novri Nur Rizkia','P','3A','SDNP1-3A-0024'),
    ('3166038769','222301049','Nurafifah Khoirunnisa','P','5A','SDNP1-5A-0023'),
    ('3176203473','242501050','Oktavia Rukmayanti','P','3B','SDNP1-3B-0021'),
    ('3149324585','212201039','Panji Maulana Akbar','L','6B','SDNP1-6B-0019'),
    ('3156883357','222301050','PUTRA NUUR HAJAR ASWAD','L','5B','SDNP1-5B-0027'),
    ('3156400280','222301051','Putri Alysa Hanifah','P','5B','SDNP1-5B-0028'),
    ('3201932496','262701051','Qiyas Alhasan Muwaffaq','L','1A','SDNP1-1A-0031'),
    ('0142700977','222302086','Queensy Cahaya Zylvanaya Herdiansyah','P','6B','SDNP1-6B-0020'),
    ('3175571905','242502066','Rael Muhammad Gibran','L','4A','SDNP1-4A-0028'),
    ('3189025494','242501051','RAFANDRA AQLAN MUQIEN','L','3B','SDNP1-3B-0022'),
    ('3160875196','242502067','Rafasha Ramadhan','L','4B','SDNP1-4B-0018'),
    ('3176460808','242501052','Raffasya Muhammad Fachri','L','3A','SDNP1-3A-0025'),
    ('3195539934','262701052','Rafqa Hafizhan Syaputra','L','1A','SDNP1-1A-0032'),
    ('3189618142','252601060','RAHIEL ZELIKHA DARMAWAN','P','2B','SDNP1-2B-0032'),
    ('3165219250','222301053','Raihan Rizki Ramadan','L','5A','SDNP1-5A-0024'),
    ('3206868508','262701053','RAINNARA ZYTKHA DARMAWAN','P','1B','SDNP1-1B-0021'),
    ('3165549814','222301054','Raisa Mardiah','P','5A','SDNP1-5A-0025'),
    ('3162436728','222301056','Raisa Putri Elysia Sadira','P','5B','SDNP1-5B-0029'),
    ('3159522795','222301055','Raisha Nurfaidah Arifin','P','5A','SDNP1-5A-0026'),
    ('3150291943','252604076','RAKA SABIAN HANIF','L','4B','SDNP1-4B-0019'),
    ('3151373773','232402074','RANIA NURMALASARI','P','5B','SDNP1-5B-0030'),
    ('3146370762','222301059','Raska Aditya','L','5A','SDNP1-5A-0027'),
    ('3183853644','252601061','RATU ASMARA WULAN','P','2A','SDNP1-2A-0029'),
    ('3158883257','262704077','RAYI SYAIBAN HANIF','L','4B','SDNP1-4B-0020'),
    ('3194394559','252601062','Reyhan Atha Ardana','L','2A','SDNP1-2A-0030'),
    ('3149375220','222301060','Reyhan Chaska','L','5B','SDNP1-5B-0031'),
    ('3188122115','252601063','REYHAN ROHAENDI','L','2B','SDNP1-2B-0033'),
    ('3182476635','252601064','Ridho Alfarizqi Syahputra','L','2A','SDNP1-2A-0031'),
    ('3155228223','222301061','Rinda Alifya Putri','P','5B','SDNP1-5B-0032'),
    ('3168689712','232401050','Rizka Randiny Putri','P','4B','SDNP1-4B-0021'),
    ('3173772502','252602074','ROSHY ELBARRA ATTABAIS','L','3B','SDNP1-3B-0023'),
    ('3165669324','242501053','Safira Nursyifa Al-Afifah','P','3B','SDNP1-3B-0024'),
    ('3172565302','242501054','SAGARA RADJA ALBANI DJORGHIE','L','3B','SDNP1-3B-0025'),
    ('3160070389','232401051','Sakha Maulana Hamizan','L','4A','SDNP1-4A-0029'),
    ('3158904198','222301063','Sakila Kamilatunnisa','P','5B','SDNP1-5B-0033'),
    ('3165968812','232401052','Salma Fauziyah','P','4B','SDNP1-4B-0022'),
    ('3159944049','222301064','Salma Nur Afifah','P','5A','SDNP1-5A-0028'),
    ('3146789741','212201040','Salsa Wahdatul Fathiyah','P','6A','SDNP1-6A-0018'),
    ('3154605277','222301065','Salsabila Ayu hanifa','P','5A','SDNP1-5A-0029'),
    ('3161347713','232401053','Salshabila Nadzifatul Aghnia','P','4A','SDNP1-4A-0030'),
    ('3164928184','232401054','Salwa Rahmatul Hidayah','P','4A','SDNP1-4A-0031'),
    ('3162090548','232401055','Sekar Indra Yani','P','4B','SDNP1-4B-0023'),
    ('3189336777','252601065','Septian Permana','L','2A','SDNP1-2A-0032'),
    ('3168159336','232401056','Setiani oktavia Putri','P','4B','SDNP1-4B-0024'),
    ('3203611563','262701054','Shafa Aqila Putri Nurcahyawati','P','1A','SDNP1-1A-0033'),
    ('3149344504','212201041','Shahdan Alfi Pratama','L','6A','SDNP1-6A-0019'),
    ('3172264127','242501055','SHAHIA AZZAHRA','P','3B','SDNP1-3B-0026'),
    ('3194623865','262701055','Shahida Aulia','P','1A','SDNP1-1A-0034'),
    ('3201671040','262701056','Shaka Radeya Al-Farabi','L','1B','SDNP1-1B-0022'),
    ('3147339766','222301066','Shakila Tassa febrianti','P','5A','SDNP1-5A-0030'),
    ('3179825238','242501056','Shanaya Putri Santana','P','3B','SDNP1-3B-0027'),
    ('3151279012','212201042','Shaqira Anora Zafira','P','6A','SDNP1-6A-0020'),
    ('3204438829','262701057','Shaumi Nurjani Saputri','P','1A','SDNP1-1A-0035'),
    ('3164518546','232401057','Sheeva Aqila Putri','P','4B','SDNP1-4B-0025'),
    ('3164637875','232401058','Siti Aira Rahma','P','4B','SDNP1-4B-0026'),
    ('3185162654','252602073','SITI AMALIA NURFADILAH','P','3A','SDNP1-3A-0026'),
    ('3163396596','232401059','Siti Azzahrah Hamid','P','4B','SDNP1-4B-0027'),
    ('3169980540','232401060','Siti Jainab Heriansyah','P','4B','SDNP1-4B-0028'),
    ('3175891165','242501057','Siva Aqila Qirani','P','3A','SDNP1-3A-0027'),
    ('3159654644','222301068','Sofia Wardah Nabila','P','5A','SDNP1-5A-0031'),
    ('3183149997','252602076','Subhan Ramdani','L','3A','SDNP1-3A-0028'),
    ('3165577213','232401061','Sulthan Nazhirul Asrofi','L','4B','SDNP1-4B-0029'),
    ('3206240164','262701058','Tanisha Zaara Mecca','P','1B','SDNP1-1B-0023'),
    ('3199029094','262701059','TARISYA INTAN YULIYANI','P','1A','SDNP1-1A-0036'),
    ('3181664120','252601069','Ulfa Aliya fitri','P','2B','SDNP1-2B-0034'),
    ('3166559159','232401063','Varadisya Indra Alzeina','P','4A','SDNP1-4A-0032'),
    ('3182138081','252601070','Vina Nuraina','P','2A','SDNP1-2A-0033'),
    ('3146452277','212201043','Wilfa Alfiani','P','6B','SDNP1-6B-0021'),
    ('3130253027','232403077','Wilian Herdiansyah','L','6B','SDNP1-6B-0022'),
    ('3165444581','232401064','WISNU PUTRA PRIANTO','L','4B','SDNP1-4B-0030'),
    ('3208324455','262701060','Yasira Syakir','P','1A','SDNP1-1A-0037'),
    ('3177844178','242501058','Yasmin Arumi Ramdan','P','3A','SDNP1-3A-0029'),
    ('3146416534','212201044','Yasmina Septia Khoirunnisa','P','6A','SDNP1-6A-0021'),
    ('3190830310','262701061','Yusuf Cahaya Al Fatih','L','1A','SDNP1-1A-0038'),
    ('3195277804','252601071','Zafran Hamizan Kamil','L','2A','SDNP1-2A-0034'),
    ('3151620418','222301069','Zahira Arsyfa','P','5A','SDNP1-5A-0032'),
    ('0149902761','212201046','Zahra Meyra Puteri','P','6B','SDNP1-6B-0023'),
    ('3185145691','242501059','Zaina Atilla Alifiana','P','3B','SDNP1-3B-0028'),
    ('3206435345','262701062','ZAVIRA DARA AISA','P','1A','SDNP1-1A-0039'),
    ('3198771412','262701063','ZAYN AZRIL RAFATAR','L','1B','SDNP1-1B-0024'),
    ('3177497742','232401066','Zhafira Kurnia Putri','P','4B','SDNP1-4B-0031'),
    ('3179449472','242501060','ZIANDRA ARKHAN RAFISKY','L','3B','SDNP1-3B-0029'),
    ('3162977605','232401067','Zidan Anggara Agam','L','4B','SDNP1-4B-0032'),
    ('3209048349','262701064','Zildjiad Ahmad Dewudj','L','1A','SDNP1-1A-0040'),
    ('3159265266','222301070','Zulfikar Pratama Ginanjar','L','5B','SDNP1-5B-0034')
)
insert into public.students (nisn, nis, full_name, gender, class_id, barcode_code)
select
  s.nisn, s.nis, s.full_name, s.gender, cm.id, s.barcode_code
from seed_students s
join class_map cm on cm.name = s.class_name
on conflict (barcode_code) do update set
  nisn = coalesce(excluded.nisn, public.students.nisn),
  nis = coalesce(excluded.nis, public.students.nis),
  full_name = excluded.full_name,
  gender = excluded.gender,
  class_id = excluded.class_id,
  is_active = true;

-- 6. Relasi wali murid <-> siswa (siswa pertama di 1A & 4A)
-- Dijalankan hanya jika profile wali demo ada (agar aman bila pembuatan auth.users gagal di remote).
insert into public.student_guardians (guardian_id, student_id, relation)
select '00000000-0000-0000-0000-000000000004'::uuid, id, 'orang_tua'
from public.students st
where st.barcode_code = 'SDNP1-1A-0001'
  and exists (select 1 from public.profiles p where p.id = '00000000-0000-0000-0000-000000000004'::uuid)
  and not exists (
    select 1 from public.student_guardians sg
    where sg.guardian_id = '00000000-0000-0000-0000-000000000004'::uuid
      and sg.student_id = st.id
  );

insert into public.student_guardians (guardian_id, student_id, relation)
select '00000000-0000-0000-0000-000000000005'::uuid, id, 'orang_tua'
from public.students st
where st.barcode_code = 'SDNP1-4A-0001'
  and exists (select 1 from public.profiles p where p.id = '00000000-0000-0000-0000-000000000005'::uuid)
  and not exists (
    select 1 from public.student_guardians sg
    where sg.guardian_id = '00000000-0000-0000-0000-000000000005'::uuid
      and sg.student_id = st.id
  );

-- 7. Sesi presensi hari ini untuk setiap kelas
insert into public.attendance_sessions (session_date, class_id, learning_mode, notes)
select current_date, c.id, 'TATAP_MUKA', 'Sesi otomatis seed hari ini'
from public.classes c
on conflict (session_date, class_id) do nothing;

-- 8. Contoh presensi hari ini (H / I / S / A / PERLU_VERIFIKASI) untuk demo grafik & kalender
insert into public.attendances (
  session_id, session_date, target_type, student_id, teacher_id, class_id,
  method, status, latitude, longitude, accuracy_meters, distance_meters,
  is_within_radius, location_status, needs_admin_verification, notes, recorded_by, verified_by, verified_at
)
select
  s.id,
  current_date,
  'SISWA',
  st.id,
  null,
  st.class_id,
  'SCAN_BARCODE',
  case
    when st.barcode_code = 'SDNP1-1A-0002' then 'IZIN'
    when st.barcode_code = 'SDNP1-1A-0003' then 'SAKIT'
    when st.barcode_code = 'SDNP1-4A-0003' then 'ALPA'
    when st.barcode_code = 'SDNP1-4A-0004' then 'PERLU_VERIFIKASI'
    else 'HADIR'
  end,
  case when st.barcode_code = 'SDNP1-4A-0004' then -6.9755 else -6.9719 end,
  case when st.barcode_code = 'SDNP1-4A-0004' then 107.5835 else 107.5791 end,
  12,
  case when st.barcode_code = 'SDNP1-4A-0004' then 531.4 else 4.2 end,
  case when st.barcode_code = 'SDNP1-4A-0004' then false else true end,
  case when st.barcode_code = 'SDNP1-4A-0004' then 'OUTSIDE_RADIUS' else 'VALID' end,
  case when st.barcode_code = 'SDNP1-4A-0004' then true else false end,
  case when st.barcode_code = 'SDNP1-4A-0004' then 'Scan dari luar radius, menunggu verifikasi' else null end,
  case when exists (select 1 from public.profiles p where p.id = c.homeroom_teacher_id) then c.homeroom_teacher_id else null end,
  case when st.barcode_code = 'SDNP1-4A-0004' then null
       when exists (select 1 from public.profiles p where p.id = c.homeroom_teacher_id) then c.homeroom_teacher_id
       else null end,
  case when st.barcode_code = 'SDNP1-4A-0004' then null
       when exists (select 1 from public.profiles p where p.id = c.homeroom_teacher_id) then now()
       else null end
from public.students st
join public.classes c on c.id = st.class_id
join public.attendance_sessions s on s.class_id = st.class_id and s.session_date = current_date
where st.barcode_code in ('SDNP1-1A-0001','SDNP1-1A-0002','SDNP1-1A-0003','SDNP1-4A-0001','SDNP1-4A-0003','SDNP1-4A-0004')
  and not exists (
    select 1 from public.attendances a
    where a.target_type = 'SISWA'
      and a.student_id = st.id
      and a.session_date = current_date
  );

-- Contoh presensi mandiri guru hari ini (hanya jika profile guru demo ada)
insert into public.attendances (
  session_date, target_type, teacher_id, class_id, method, status,
  latitude, longitude, accuracy_meters, distance_meters, is_within_radius,
  location_status, needs_admin_verification, recorded_by, verified_by, verified_at
)
select
  current_date,
  'GURU',
  '00000000-0000-0000-0000-000000000002'::uuid,
  c.id,
  'GPS_MANDIRI',
  'HADIR',
  -6.9719,
  107.5791,
  10,
  4.2,
  true,
  'VALID',
  false,
  '00000000-0000-0000-0000-000000000002'::uuid,
  '00000000-0000-0000-0000-000000000002'::uuid,
  now()
from public.classes c
where c.name = '1A'
  and exists (select 1 from public.profiles p where p.id = '00000000-0000-0000-0000-000000000002'::uuid)
  and not exists (
    select 1 from public.attendances a
    where a.target_type = 'GURU'
      and a.teacher_id = '00000000-0000-0000-0000-000000000002'::uuid
      and a.session_date = current_date
  );