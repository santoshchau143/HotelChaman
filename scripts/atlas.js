import { randomBytes } from "node:crypto"
import { lookup, resolveSrv } from "node:dns/promises"
import { isDeepStrictEqual } from "node:util"
import bcrypt from "bcryptjs"
import mongoose from "mongoose"
import { connectDB, databaseSupportsTransactions } from "../src/lib/db.js"
import { Admin, allModels, Guest, HotelSettings } from "../src/models/index.js"
import { guestValidator, seedServices, setupAdmin, setupDatabase } from "../src/services/setup.js"
import { HOTEL_NAME, HOTEL_PHONE } from "../src/config/hotel.js"
import { emailAddress, passwordInput, phoneNumber, string } from "../src/lib/validation.js"
import { login, revokeSession, sessionAccount, signSession } from "../src/services/auth.js"

const database = "grand_hotel_chaman"
const approvedHost = process.env.ATLAS_EXPECTED_HOST?.toLowerCase()
const approvedUsername = process.env.ATLAS_EXPECTED_USERNAME
const action = process.argv[2]
const results = {}
let step = "configuration"

function target(value) {
  const uri = new URL(value)
  if (uri.protocol !== "mongodb+srv:" || !/^[a-z0-9.-]+\.mongodb\.net$/i.test(uri.hostname) ||
      uri.hostname !== approvedHost || !approvedUsername || decodeURIComponent(uri.username) !== approvedUsername ||
      uri.pathname !== "/" + database || !uri.password || uri.port || uri.hash) {
    throw new Error("invalid target")
  }
  const options = new URLSearchParams(uri.search.toLowerCase())
  if (["tls", "ssl"].some(key => options.getAll(key).some(option => option !== "true")) ||
      ["tlsinsecure", "tlsallowinvalidcertificates", "tlsallowinvalidhostnames"].some(key =>
        options.getAll(key).some(option => option !== "false")) ||
      options.getAll("retrywrites").includes("false")) throw new Error("invalid options")
  return uri
}

async function checkPermissions(db) {
  const { authInfo } = await db.admin().command({ connectionStatus: 1, showPrivileges: true })
  const users = authInfo?.authenticatedUsers ?? []
  const roles = authInfo?.authenticatedUserRoles ?? []
  const privileges = authInfo?.authenticatedUserPrivileges ?? []
  results.authenticatedExpectedIdentity = users.length === 1 && users[0].user === approvedUsername
  results.atlasAdminAbsent = !roles.some(({ role }) => role === "atlasAdmin")
  results.exactScopedReadWriteRole = roles.length === 1 && roles[0].role === "readWrite" && roles[0].db === database
  const appActions = ["find", "insert", "update", "remove", "createCollection", "createIndex"]
  const scopedActions = new Set(privileges.filter(({ resource }) => resource.db === database && resource.collection === "")
    .flatMap(({ actions }) => actions))
  results.scopedApplicationActions = appActions.every(action => scopedActions.has(action))
  results.exclusiveDataScope = !privileges.some(({ resource, actions }) =>
    (resource.anyResource || (!resource.cluster && resource.db !== database)) && actions.some(action => appActions.includes(action)))
  if (!results.authenticatedExpectedIdentity || !results.atlasAdminAbsent || !results.exactScopedReadWriteRole ||
      !results.scopedApplicationActions || !results.exclusiveDataScope) throw new Error("unexpected user or database permissions")
}

async function inspect(db) {
  const definitions = new Map((await db.listCollections().toArray()).map(item => [item.name, item]))
  const expected = new Set(allModels.map(model => model.collection.name))
  const unexpected = [...definitions.keys()].some(name => !expected.has(name))
  let emptyBusinessCollections = !unexpected
  for (const name of definitions.keys()) {
    if (expected.has(name) && name !== HotelSettings.collection.name && await db.collection(name).findOne({}, { projection: { _id: 1 } })) {
      emptyBusinessCollections = false
    }
  }
  const defaults = definitions.has(HotelSettings.collection.name) ?
    await HotelSettings.find({}, { _id: 0, __v: 0, createdAt: 0, updatedAt: 0 }).limit(2).lean() : []
  const baseline = new HotelSettings({ hotelName: HOTEL_NAME, contactNumber: HOTEL_PHONE }).toObject({ versionKey: false })
  delete baseline._id
  const expectedSettings = defaults.length === 0 || (defaults.length === 1 && isDeepStrictEqual(defaults[0], baseline))
  return { definitions, emptyBusinessCollections, expectedSettings, unexpected }
}

async function schema(db, definitions) {
  let declaredIndexesVerified = 0
  for (const model of allModels) {
    if (!definitions.has(model.collection.name)) continue
    const actual = await db.collection(model.collection.name).indexes()
    for (const [keys, options] of model.schema.indexes()) {
      if (actual.some(index => isDeepStrictEqual(Object.entries(index.key), Object.entries(keys)) &&
          Boolean(index.unique) === Boolean(options.unique) &&
          isDeepStrictEqual(index.partialFilterExpression, options.partialFilterExpression) &&
          index.expireAfterSeconds === options.expireAfterSeconds && (!options.name || index.name === options.name))) {
        declaredIndexesVerified++
      }
    }
  }
  const guest = definitions.get(Guest.collection.name)?.options
  return {
    expectedCollections: allModels.length,
    collectionsPresent: allModels.filter(model => definitions.has(model.collection.name)).length,
    expectedIndexes: allModels.reduce((count, model) => count + model.schema.indexes().length, 0),
    declaredIndexesVerified,
    guestValidator: isDeepStrictEqual(guest?.validator, guestValidator) &&
      guest.validationLevel === "strict" && guest.validationAction === "error"
  }
}

async function verifyAdminBootstrap() {
  const email = emailAddress(process.env.ADMIN_EMAIL)
  const phone = phoneNumber(process.env.ADMIN_PHONE)
  const name = string(process.env.ADMIN_NAME, "admin name", 2)
  const password = passwordInput(process.env.ADMIN_PASSWORD)
  const account = await Admin.findOne({ email, phone, bootstrapKey: "first" }).select("+passwordHash").lean()
  if (!account || account.fullName !== name || account.role !== "ADMIN" || !account.isActive ||
      account.phoneVerifiedAt || await Admin.countDocuments() !== 1 ||
      bcrypt.getRounds(account.passwordHash) !== 12 || !await bcrypt.compare(password, account.passwordHash)) {
    throw new Error("administrator bootstrap verification failed")
  }
  results.adminAccountAndBcrypt = "PASS"
  const repeatCreated = await setupAdmin()
  const unchanged = await Admin.findById(account._id).select("+passwordHash").lean()
  if (repeatCreated || !unchanged || unchanged.passwordHash !== account.passwordHash ||
      unchanged.email !== account.email || unchanged.phone !== account.phone || await Admin.countDocuments() !== 1) {
    throw new Error("administrator bootstrap is not repeatable")
  }
  results.adminBootstrapIdempotent = "PASS"
  process.env.JWT_SECRET = randomBytes(32).toString("hex")
  const client = randomBytes(16).toString("hex")
  const emailLogin = await login("admin", { identifier: email, password }, client)
  const mobileLogin = await login("admin", { identifier: phone, password }, client)
  if (!emailLogin._id.equals(account._id) || !mobileLogin._id.equals(account._id)) throw new Error("login identity differs")
  results.adminEmailAndMobileLogin = "PASS"
  try {
    await login("admin", { identifier: email, password: randomBytes(24).toString("base64url") }, client)
    throw new Error("unexpected password acceptance")
  } catch (error) {
    if (error.status !== 401) throw error
  }
  results.adminIncorrectPasswordRejected = "PASS"
  const token = signSession("admin", emailLogin)
  const request = { cookies: { get: () => ({ value: token }) } }
  const session = await sessionAccount(request, "admin")
  if (!session._id.equals(account._id)) throw new Error("session identity differs")
  await revokeSession(request, "admin")
  if (await sessionAccount(request, "admin", false)) throw new Error("session remained active")
  results.adminSessionRevoked = "PASS"
}

try {
  if (!["check", "initialize", "verify", "bootstrap-admin", "seed-services"].includes(action) ||
      (["initialize", "bootstrap-admin", "seed-services"].includes(action) && process.argv[3] !== "--approved")) throw new Error("missing approval flag")
  const privateUri = process.env.ATLAS_MONGODB_URI
  const uri = target(privateUri)
  results.configuration = "PASS"
  step = "srv"
  const entries = await resolveSrv("_mongodb._tcp." + uri.hostname)
  if (!entries.length) throw new Error("no SRV hosts")
  results.srv = "PASS"
  step = "dns"
  await Promise.all(entries.map(entry => lookup(entry.name)))
  results.dns = "PASS"
  step = "tls-authentication-ping"
  process.env.MONGODB_URI = privateUri
  let connection
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const connected = await connectDB()
      connection = connected.connection
      results.connectionAttempts = attempt
      break
    } catch (error) {
      if (attempt === 2) throw error
    }
  }
  const db = connection.db
  await db.command({ ping: 1 })
  if (db.databaseName !== database) throw new Error("wrong database")
  results.tlsAuthenticationPing = "PASS"
  results.selectedDatabase = "PASS"
  step = "topology"
  results.transactionsAdvertised = await databaseSupportsTransactions()
  step = "read-access"
  const initial = await inspect(db)
  results.readAccess = "PASS"
  results.unexpectedCollections = initial.unexpected
  results.businessCollectionsEmpty = initial.emptyBusinessCollections
  results.settingsMatchInitialDefaults = initial.expectedSettings
  results.collectionsCount = initial.definitions.size
  step = "permission-scope"
  await checkPermissions(db)
  if (action === "initialize") {
    step = "freshness"
    if (!initial.emptyBusinessCollections || !initial.expectedSettings) throw new Error("unexpected records")
    step = "approved-initialization"
    await setupDatabase()
    results.initialization = "PASS"
  }
  if (action !== "check") {
    step = "schema-verification"
    const definitions = action === "initialize" ? (await inspect(db)).definitions : initial.definitions
    results.schema = await schema(db, definitions)
    const value = results.schema
    if (!value.guestValidator || value.collectionsPresent !== value.expectedCollections ||
        value.declaredIndexesVerified !== value.expectedIndexes) throw new Error("schema differs")
  }
  if (action === "bootstrap-admin") {
    step = "approved-admin-bootstrap"
    results.adminCreated = await setupAdmin()
    step = "admin-bootstrap-verification"
    await verifyAdminBootstrap()
  }
  if (action === "seed-services") {
    step = "approved-service-seed"
    await seedServices()
    results.serviceSeed = "PASS"
  }
  console.log(JSON.stringify(results))
} catch (error) {
  if (error?.code === 13) results.authorizationDenied = true
  console.log(JSON.stringify({ ...results, failureStage: step }))
  process.exitCode = 1
} finally {
  await mongoose.disconnect()
}
