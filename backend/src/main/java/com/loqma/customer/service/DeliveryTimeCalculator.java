package com.loqma.customer.service;

import org.springframework.stereotype.Component;

@Component
public class DeliveryTimeCalculator {

    private static final double EARTH_RADIUS_KM = 6371.0;
    private static final double ROAD_FACTOR = 1.3;       
    private static final double AVERAGE_SPEED_KMH = 30.0;

   
    public Integer estimateMinutes(String restaurantGps, Double prepTime,
                                   Double customerLat, Double customerLng) {
        if (customerLat == null || customerLng == null) {
            return null;
        }
        double[] restaurant = parse(restaurantGps);
        if (restaurant == null) {
            return null;
        }
        double km = distanceKm(restaurant[0], restaurant[1], customerLat, customerLng) * ROAD_FACTOR;
        double travelMinutes = km / AVERAGE_SPEED_KMH * 60;
        double prepMinutes = prepTime == null ? 0 : prepTime;
        return (int) Math.ceil(prepMinutes + travelMinutes);
    }

  
    public boolean isValidGps(String gps) {
        double[] p = parse(gps);
        return p != null && p[0] >= -90 && p[0] <= 90 && p[1] >= -180 && p[1] <= 180;
    }


    public Double roadDistanceKm(String gpsA, String gpsB) {
        double[] a = parse(gpsA);
        double[] b = parse(gpsB);
        if (a == null || b == null) {
            return null;
        }
        return distanceKm(a[0], a[1], b[0], b[1]) * ROAD_FACTOR;
    }

  
    public Integer estimateMinutes(String restaurantGps, Double prepTime, String customerGps) {
        double[] c = parse(customerGps);
        if (c == null) {
            return null;
        }
        return estimateMinutes(restaurantGps, prepTime, c[0], c[1]);
    }


    private double[] parse(String gps) {
        if (gps == null) {
            return null;
        }
        String[] parts = gps.split(",");
        if (parts.length != 2) {
            return null;
        }
        try {
            return new double[] { Double.parseDouble(parts[0].trim()), Double.parseDouble(parts[1].trim()) };
        } catch (NumberFormatException e) {
            return null;
        }
    }

  
    private double distanceKm(double lat1, double lng1, double lat2, double lng2) {
        double dLat = Math.toRadians(lat2 - lat1);
        double dLng = Math.toRadians(lng2 - lng1);
        double a = Math.sin(dLat / 2) * Math.sin(dLat / 2)
                + Math.cos(Math.toRadians(lat1)) * Math.cos(Math.toRadians(lat2))
                * Math.sin(dLng / 2) * Math.sin(dLng / 2);
        return EARTH_RADIUS_KM * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    }
}