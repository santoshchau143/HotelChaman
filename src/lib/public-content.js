import { HOTEL_POLICY } from "../config/hotel-policy.js"
import { cache } from "react"
import { connectDB } from "./db.js"
import { hotelSettings } from "../services/admin.js"
import { HOTEL_NAME, HOTEL_PHONE, HOTEL_ADDRESS, ROOM_CATEGORIES } from "../config/hotel.js"
import { Room, Service } from "../models/index.js"
import { bookableRooms } from "../services/booking.js"

export const publicSettings = cache(async function publicSettings() {
  try {
    await connectDB()
    const settings = await hotelSettings(true)
    return { ...settings, checkInTime: HOTEL_POLICY.checkInTime, checkOutTime: HOTEL_POLICY.checkOutTime, hotelName: settings?.hotelName || HOTEL_NAME, address: settings?.address ?? HOTEL_ADDRESS,
      contactNumber: settings?.contactNumber ?? HOTEL_PHONE, whatsappNumber: settings?.whatsappNumber ?? process.env.NEXT_PUBLIC_WHATSAPP_NUMBER }
  } catch {
    return { hotelName: HOTEL_NAME, contactNumber: HOTEL_PHONE, address: HOTEL_ADDRESS, checkInTime: HOTEL_POLICY.checkInTime, checkOutTime: HOTEL_POLICY.checkOutTime }
  }
})
export async function activeServices() {
  try {
    await connectDB()
    return await Service.find({ isActive: true }).select("slug name description images priceInPaise displayOrder").sort({ displayOrder: 1 }).lean()
  } catch {
    return null
  }
}


export async function roomCategories() {
  try {
    await connectDB()
    const rows = await Room.aggregate([
      { $match: { ...bookableRooms(), isDemo: { $ne: true } } },
      { $group: { _id: "$roomType", rate: { $min: "$priceInPaise" }, capacity: { $max: "$capacity" } } }
    ])
    return ROOM_CATEGORIES.map(category => {
      const row = rows.find(item => item._id === category.type)
      return { ...category, priceInPaise: row?.rate, capacity: row?.capacity }
    })
  } catch {
    return ROOM_CATEGORIES.map(category => ({ ...category, priceInPaise: undefined }))
  }
}
