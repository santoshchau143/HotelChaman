# MongoDB Atlas Free Tier setup

1. Sign in to Atlas privately, open or create the `HotelChaman` project, and choose **Create** or **Build a Database**. Select **Free** (formerly M0), AWS, and Mumbai if the Free selector offers it. Use `HotelChamanCluster` and skip sample data and paid add-ons. If Mumbai is absent, check AWS Singapore or another nearby region shown by the Free filter. Follow the console's tier and region labels before creating the cluster. Free storage is 512 MB including indexes. [Free cluster setup](https://www.mongodb.com/docs/atlas/tutorial/deploy-free-tier-cluster/) · [AWS regions](https://www.mongodb.com/docs/atlas/reference/amazon-aws/) · [Cluster tiers](https://www.mongodb.com/docs/atlas/manage-clusters/)
2. Under **Security → Database Access**, select the existing password-authenticated database user approved for the project. Assign `readWrite` on `grand_hotel_chaman` using a database-scoped role and restrict access to the selected cluster. Avoid global built-in roles such as Read and write to any database. Use a unique password. If Atlas refuses a required schema command, stop and record the missing privilege for review. [Database users](https://www.mongodb.com/docs/atlas/security-add-mongodb-users/)
3. Under **Network Access**, add the current public workstation IP as a single-host entry. Use an expiry for temporary access if practical. Inspect the resulting entry and remove unintended wildcard or stale entries. [IP access list](https://www.mongodb.com/docs/atlas/security/ip-access-list/)
4. Open **Connect → Drivers**, choose Node.js, and copy the Atlas-generated SRV URI. Supply the DB user and percent-encode reserved password characters where required. Set the database path to `/grand_hotel_chaman` and retain the Atlas-generated retry and majority-write options. Keep TLS verification enabled. Save the result as `ATLAS_MONGODB_URI` in the ignored `.env.atlas.local` file in the repository root. Set `ATLAS_EXPECTED_HOST` and `ATLAS_EXPECTED_USERNAME` to the cluster and existing user approved by the owner. The preflight verifies both URI fields, the live authenticated identity, the single scoped `readWrite` role and the effective privileges. Leave the local `MONGODB_URI` intact. [Atlas driver connections](https://www.mongodb.com/docs/atlas/driver-connection/)
5. Run the read-only preflight from the workspace. It reports only status labels and counts. The existing local application and automated tests continue using their own environment configuration.

   ```powershell
   node --env-file=.env.atlas.local scripts/atlas.js check
   ```

6. Obtain explicit initialization approval and verify the target shows empty business collections before running the next command. Initialization uses the same verified scoped user and stops if a required command is denied.

   ```powershell
   node --env-file=.env.atlas.local scripts/atlas.js initialize --approved
   node --env-file=.env.atlas.local scripts/atlas.js verify
   ```

Cloud administrator and inventory steps require separate approval. After explicit approval for service seeding, run `node --env-file=.env.atlas.local scripts/atlas.js seed-services --approved`. It adds missing Restaurant, Birthday Party, Engagement, Conference Hall, Reception and Marriage Party entries and preserves any existing entries. Keep demo records and real guest information out of Atlas until separately authorized. Review an encrypted export and restore plan before storing business data. The optional Free backup preview is paid. [Free cluster backup](https://www.mongodb.com/docs/atlas/backup/cloud-backup/free-cluster-backup/)
