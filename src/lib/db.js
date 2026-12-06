import mongoose from "mongoose"

const cache = globalThis.__chamanMongo ??= { connection: null, promise: null }
export async function connectDB() {
  const uri = process.env.MONGODB_URI
  if (!uri || !/^mongodb(?:\+srv)?:\/\/.+\/[^/?]+(?:\?|$)/.test(uri)) {
    throw new Error("A MongoDB URI with an explicit database is required.")
  }
  if (process.env.NETLIFY === "true" && !uri.startsWith("mongodb+srv://")) {
    throw new Error("Netlify requires a separate Atlas database.")
  }
  const query = new URLSearchParams(uri.split("?")[1]?.toLowerCase())
  const insecure = ["tlsallowinvalidcertificates", "tlsallowinvalidhostnames", "tlsinsecure"].some(key => query.getAll(key).includes("true"))
  if (insecure || (uri.startsWith("mongodb+srv://") && ["tls", "ssl"].some(key => query.getAll(key).includes("false")))) {
    throw new Error("MongoDB TLS verification must remain enabled.")
  }
  if (cache.connection) return cache.connection
  cache.promise ??= mongoose.connect(uri, {
    autoIndex: false, autoCreate: false, serverSelectionTimeoutMS: 5000, maxPoolSize: 10
  }).catch(() => {
    cache.promise = null
    throw new Error("Database connection failed.")
  })
  cache.connection = await cache.promise
  return cache.connection
}

export async function databaseSupportsTransactions() {
  const { connection } = await connectDB()
  const hello = await connection.db.admin().command({ hello: 1 })
  return Boolean(hello.logicalSessionTimeoutMinutes && (hello.setName || hello.msg === "isdbgrid"))
}

export function assertTestUri(uri) {
  if (!/^mongodb:\/\/(?:localhost|127\.0\.0\.1):27017\/grand_hotel_chaman_test(?:_[a-z0-9]+)?$/.test(uri || "")) {
    throw new Error("Tests require a dedicated loopback grand_hotel_chaman_test database on 27017.")
  }
  return uri
}

