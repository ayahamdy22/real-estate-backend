## Description

[Nest](https://github.com/nestjs/nest) framework TypeScript starter repository.

## Project setup

```bash
$ npm install
```

## Compile and run the project

```bash
# development
$ cd

# watch mode
$ npm run start:dev

# production mode
$ npm run start:prod
```

## Run tests

```bash
# unit tests
$ npm run test

# e2e tests
$ npm run test:e2e

# test coverage
$ npm run test:cov
```
# to create  folder
$ npx nest g resource leads

## API Endpoints

🔐 Auth Module (/auth)

### Register Company & Admin User

URL: /auth/register

Method: POST

Request Body:

JSON
{
"companyName": "String (Required)",
"companyEmail": "String (Optional, Email)",
"userName": "String (Required)",
"userEmail": "String (Required, Email)",
"password": "String (Required, Min 6 chars)"
}
Success Response (201 Created):

JSON
{
"message": "Registration successful",
"user": {
"id": "String",
"name": "String",
"email": "String",
"role": "ADMIN",
"companyId": "String"
}
}

### User Login

URL: /auth/login

Method: POST

Request Body:

## `

JSON
{
"email": "String (Required, Email)",
"password": "String (Required)"
}

## `

Success Response (200 OK):

JSON
{
"message": "Login successful",
"token": "eyJhbGciOiJIUzI1Ni...",
"user": {
"id": "String",
"name": "String",
"email": "String",
"role": "ADMIN",
"companyId": "String"
}
}

######

###### database cloud Aiven

Service URI: mysql://avnadmin:AVNS_a5NCOESxgERdURHH3-C@mysql-2cb71d59-real-estate.g.aivencloud.com:12724/defaultdb?ssl-mode=REQUIRED
Database name: defaultdb
Host: Host
Port: 12724
User: avnadmin
Password: AVNS_a5NCOESxgERdURHH3-C
SSL mode: REQUIRED

## Stay in touch

- Author - [Aya Bandary](https://twitter.com/kammysliwiec)
- Website - [https://nestjs.com](https://nestjs.com/)
- Twitter - [@nestframework](https://twitter.com/nestframework)
